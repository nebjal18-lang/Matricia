// Essai de restauration : sauvegarde la base LOCALE, la restaure dans un conteneur jetable sans réseau,
// puis compare tables, contenu et objets. La base source est seulement lue. Aucune connexion distante :
// la source est un conteneur Docker local désigné par son nom.
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { closeSync, openSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const source = process.argv[2] ?? "supabase_db_Matricia";
if (!/^supabase_db_[A-Za-z0-9_-]{1,40}$/u.test(source)) throw new Error("RESTORE_SOURCE_MUST_BE_A_LOCAL_SUPABASE_CONTAINER");

const image = "public.ecr.aws/supabase/postgres:17.6.1.166";
const token = randomUUID();
const target = `matricia_restore_${token.slice(0, 8)}`;
const directory = resolve("work", "restore-rehearsal", token);
const dumpFile = resolve(directory, "database.dump");
const rolesFile = resolve(directory, "roles.sql");
const environmentFile = resolve(directory, "target.env");
const started = Date.now();

const docker = (args, options = {}) => execFileSync("docker", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["pipe", "pipe", "pipe"], timeout: 600_000, ...options });
const psql = (container, database, statement) =>
  docker(["exec", "-i", container, "psql", "-X", "-U", "supabase_admin", "-d", database, "-Atq", "-F", "\t", "-v", "ON_ERROR_STOP=1"], { input: statement }).trim();

function dumpTo(file, args) {
  const descriptor = openSync(file, "w", 0o600);
  try { execFileSync("docker", ["exec", source, ...args], { stdio: ["ignore", descriptor, "pipe"], timeout: 600_000 }); }
  finally { closeSync(descriptor); }
}

const schemas = "('public','private','auth','storage','supabase_migrations')";
const tableList = `select format('%I.%I', schemaname, tablename) from pg_tables where schemaname in ${schemas} order by 1`;
const objects = `
select 'functions', count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ${schemas}
union all select 'row security policies', count(*) from pg_policies where schemaname in ${schemas}
union all select 'tables with row security', count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ${schemas} and c.relkind = 'r' and c.relrowsecurity
union all select 'triggers', count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname in ${schemas} and not t.tgisinternal
union all select 'constraints', count(*) from pg_constraint k join pg_namespace n on n.oid = k.connamespace where n.nspname in ${schemas}
union all select 'indexes', count(*) from pg_indexes where schemaname in ${schemas}
union all select 'table grants', count(*) from information_schema.role_table_grants where table_schema in ${schemas} and grantee in ('anon','authenticated','service_role')
union all select 'function grants', count(*) from information_schema.role_routine_grants where routine_schema in ${schemas} and grantee in ('anon','authenticated','service_role')
order by 1`;

/** One row per table: name, row count, content fingerprint. */
function contents(container, database, tables) {
  const statement = tables.map((table) => `select '${table.replaceAll("'", "''")}', count(*), coalesce(md5(string_agg(md5(t::text), '' order by md5(t::text))), '') from ${table} t`).join("\nunion all\n");
  return psql(container, database, `set timezone = 'UTC';\nset datestyle = 'ISO, YMD';\n${statement}\norder by 1;`);
}

let created = false;
const report = { source, image, startedAt: new Date(started).toISOString(), status: "failed" };
try {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  docker(["image", "inspect", image, "--format", "{{.Id}}"]);

  dumpTo(dumpFile, ["pg_dump", "-U", "supabase_admin", "-d", "postgres", "-Fc"]);
  dumpTo(rolesFile, ["pg_dumpall", "-U", "supabase_admin", "--globals-only", "--no-role-passwords"]);
  report.dumpSeconds = Math.round((Date.now() - started) / 1000);

  await writeFile(environmentFile, `POSTGRES_PASSWORD=${randomBytes(32).toString("hex")}\nPGDATA=/var/lib/postgresql/data\n`, { mode: 0o600 });
  docker(["run", "--detach", "--pull=never", "--name", target, "--network", "none", "--env-file", environmentFile, image,
    "postgres", "-D", "/etc/postgresql", "-c", "shared_preload_libraries=pg_cron", "-c", "cron.database_name=restored"]);
  created = true;
  let ready = false;
  for (let attempt = 0; attempt < 60 && !ready; attempt += 1) {
    try { docker(["exec", target, "pg_isready", "-h", "127.0.0.1", "-U", "postgres"]); ready = true; }
    catch { await new Promise((done) => setTimeout(done, 1_000)); }
  }
  if (!ready) throw new Error("RESTORE_TARGET_UNAVAILABLE");

  const restoreStarted = Date.now();
  docker(["cp", dumpFile, `${target}:/tmp/database.dump`]);
  docker(["cp", rolesFile, `${target}:/tmp/roles.sql`]);
  // Roles the image already has make harmless "already exists" errors here.
  docker(["exec", target, "psql", "-X", "-U", "supabase_admin", "-d", "postgres", "-q", "-f", "/tmp/roles.sql"]);
  psql(target, "postgres", "create database restored template template0;");
  let restoreErrors = [];
  try { docker(["exec", target, "pg_restore", "-U", "supabase_admin", "-d", "restored", "/tmp/database.dump"]); }
  catch (error) { restoreErrors = String(error.stderr ?? error.message).split("\n").filter((line) => /error:/iu.test(line)); }
  report.restoreSeconds = Math.round((Date.now() - restoreStarted) / 1000);
  report.restoreErrors = restoreErrors.slice(0, 20);
  report.restoreErrorCount = restoreErrors.length;

  const tables = psql(source, "postgres", `${tableList};`).split("\n").filter(Boolean);
  const before = contents(source, "postgres", tables).split("\n");
  const after = contents(target, "restored", tables).split("\n");
  const restoredByTable = new Map(after.map((line) => [line.split("\t")[0], line]));
  report.tables = tables.length;
  report.rows = before.reduce((total, line) => total + Number(line.split("\t")[1]), 0);
  report.differentTables = before.filter((line) => restoredByTable.get(line.split("\t")[0]) !== line).map((line) => line.split("\t")[0]);
  const sourceObjects = psql(source, "postgres", `${objects};`).split("\n");
  const targetObjects = psql(target, "restored", `${objects};`).split("\n");
  report.objects = Object.fromEntries(sourceObjects.map((line, index) => {
    const [name, count] = line.split("\t");
    return [name, { source: Number(count), restored: Number(targetObjects[index]?.split("\t")[1]) }];
  }));
  const sameObjects = Object.values(report.objects).every((value) => value.source === value.restored);
  report.status = report.restoreErrorCount === 0 && report.differentTables.length === 0 && sameObjects ? "passed" : "failed";
} catch (error) {
  report.error = String(error.stderr ?? error.message).slice(0, 2_000);
} finally {
  if (created) docker(["rm", "--force", "--volumes", target]);
  // The dump holds a full copy of the data: it never stays on disk.
  await Promise.all([dumpFile, rolesFile, environmentFile].map((file) => rm(file, { force: true })));
  report.totalSeconds = Math.round((Date.now() - started) / 1000);
  await writeFile(resolve(directory, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ ...report, objects: report.objects, evidence: resolve(directory, "report.json") }));
  process.exitCode = report.status === "passed" ? 0 : 1;
}
