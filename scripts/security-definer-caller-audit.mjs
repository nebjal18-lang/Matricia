#!/usr/bin/env node
// Plan 1.5 : inventaire en lecture seule des fonctions SECURITY DEFINER exposées par PostgREST
// (schéma public, EXECUTE pour authenticated ou anon) dont le texte, y compris celui des fonctions
// qu'elles appellent (profondeur 4), ne montre aucun contrôle d'appelant.
//
// Un « contrôle d'appelant » est la lecture de l'identité de la session : auth.uid(), auth.role(),
// auth.jwt(), request.jwt..., current_user ou session_user. Les helpers d'autorisation de Matricia
// (private.has_org_role, private.has_platform_role...) en dépendent, donc la recherche transitive
// les reconnaît. C'est une aide à la revue, pas une preuve : une fonction signalée est à lire, une
// fonction non signalée n'est pas pour autant correcte.
//
// Usage : node scripts/security-definer-caller-audit.mjs [--container=supabase_db_Matricia] [--json] [--markdown]
// --markdown : écrit sur la sortie standard le document de justification (familles de contrôle, search_path,
// écritures, ordre), à rediriger vers docs/audits/JUSTIFICATION_SECURITY_DEFINER_<date>.md.
// Cible : la base locale de développement uniquement. Aucune écriture, aucun secret lu ni affiché.
import { execFileSync } from "node:child_process";

const args = new Map(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, "").split("="); return [k, v ?? "true"]; }));
const container = args.get("container") ?? "supabase_db_Matricia";
const asJson = args.get("json") === "true";
const asMarkdown = args.get("markdown") === "true";
const MAX_DEPTH = 4;

const sql = `
select coalesce(json_agg(row_to_json(t)), '[]'::json) from (
  select n.nspname as schema, p.proname as name, pg_get_function_identity_arguments(p.oid) as args,
         p.prosecdef as secdef,
         coalesce(exists (select 1 from unnest(coalesce(p.proconfig, array[]::text[])) c where c like 'search_path=%'), false) as fixed_path,
         has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth_exec,
         has_function_privilege('anon', p.oid, 'EXECUTE') as anon_exec,
         p.prosrc as src
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where p.prokind = 'f' and n.nspname in ('public', 'private')
) t`;

let raw;
try {
  raw = execFileSync("docker", ["exec", "-i", container, "psql", "-U", "postgres", "-d", "postgres", "-At", "-P", "pager=off", "-c", sql], { encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });
} catch {
  console.error("DB_UNREACHABLE: base locale injoignable (conteneur " + container + ").");
  process.exit(2);
}
const functions = JSON.parse(raw.trim());

const IDENTITY = /auth\.uid\s*\(|auth\.role\s*\(|auth\.jwt\s*\(|request\.jwt|current_user|session_user/i;
const CALL = /\b(public|private)\.([a-z_][a-z0-9_]*)\s*\(/gi;

const byName = new Map();
for (const f of functions) {
  const key = `${f.schema}.${f.name}`.toLowerCase();
  if (!byName.has(key)) byName.set(key, []);
  byName.get(key).push(f);
}

const memo = new Map();
function guarded(f, depth = 0, seen = new Set()) {
  const id = `${f.schema}.${f.name}(${f.args})`;
  if (memo.has(id)) return memo.get(id);
  if (IDENTITY.test(f.src)) { memo.set(id, true); return true; }
  if (depth >= MAX_DEPTH || seen.has(id)) return false;
  seen.add(id);
  let result = false;
  for (const m of f.src.matchAll(CALL)) {
    const callees = byName.get(`${m[1]}.${m[2]}`.toLowerCase()) ?? [];
    if (callees.some((c) => guarded(c, depth + 1, seen))) { result = true; break; }
  }
  if (depth === 0) memo.set(id, result);
  return result;
}

// Ordre : un verrou ou une écriture qui précède le premier contrôle d'appelant (lecture de la session
// ou appel d'une fonction qui la lit) est un défaut même si un contrôle existe plus loin (audit S4).
const WRITE = /\bfor\s+(update|share|no\s+key\s+update)\b|\binsert\s+into\b|\bupdate\s+[a-z_."]+\s+set\b|\bdelete\s+from\b/i;
function firstGuardIndex(f) {
  let best = -1;
  const own = f.src.search(IDENTITY);
  if (own >= 0) best = own;
  for (const m of f.src.matchAll(CALL)) {
    const callees = byName.get(`${m[1]}.${m[2]}`.toLowerCase()) ?? [];
    if (callees.some((c) => guarded(c, 1, new Set())) && (best < 0 || m.index < best)) best = m.index;
  }
  return best;
}
function writesBeforeGuard(f) {
  const w = f.src.search(WRITE);
  if (w < 0) return false;
  const g = firstGuardIndex(f);
  return g >= 0 && w < g;
}

const exposed = functions.filter((f) => f.schema === "public" && f.secdef && (f.auth_exec || f.anon_exec));
const flagged = exposed.filter((f) => !guarded(f)).sort((a, b) => a.name.localeCompare(b.name));
// Un paramètre d'identité fourni par l'appelant sans lecture de la session est le cas le plus risqué.
const ordering = exposed.filter((f) => writesBeforeGuard(f)).sort((a, b) => a.name.localeCompare(b.name));
const ACTOR_PARAM = /\bp_(user|actor|member|recipient)[a-z_]*\s+uuid\b/i;

// Familles de contrôle d'appelant repérées dans le texte de la fonction et de celles qu'elle appelle (profondeur 4).
const FAMILIES = [
  ["PLATEFORME", /has_platform_role|has_any_questionnaire_platform_role|admin_has_queue_access|platform_user_roles/i],
  ["FRANCHISE", /has_franchise_role/i],
  ["ORGANISATION", /has_org_role|is_active_org_member|organization_members/i],
  ["BIBLIOTHEQUE", /has_library_permission|has_catalog_library_scope/i],
  ["SESSION", IDENTITY],
];
function familiesOf(f, depth = 0, seen = new Set(), found = new Set()) {
  const id = `${f.schema}.${f.name}(${f.args})`;
  if (seen.has(id)) return found;
  seen.add(id);
  for (const [label, re] of FAMILIES) if (re.test(f.src)) found.add(label);
  if (depth >= MAX_DEPTH) return found;
  for (const m of f.src.matchAll(CALL)) for (const c of byName.get(`${m[1]}.${m[2]}`.toLowerCase()) ?? []) familiesOf(c, depth + 1, seen, found);
  return found;
}
const PRIMARY = ["PLATEFORME", "FRANCHISE", "ORGANISATION", "BIBLIOTHEQUE", "SESSION"];
function primaryFamily(f) {
  const found = familiesOf(f);
  return PRIMARY.find((label) => found.has(label)) ?? "AUCUN";
}

if (asMarkdown) {
  const rows = exposed.map((f) => ({ f, family: primaryFamily(f), all: [...familiesOf(f)].sort(), writes: WRITE.test(f.src), ordering: ordering.includes(f), flagged: flagged.includes(f) }))
    .sort((a, b) => PRIMARY.concat("AUCUN").indexOf(a.family) - PRIMARY.concat("AUCUN").indexOf(b.family) || a.f.name.localeCompare(b.f.name));
  const count = (pred) => rows.filter(pred).length;
  const out = [];
  out.push("# Justification des fonctions SECURITY DEFINER exposées\n");
  out.push("Document généré par `scripts/security-definer-caller-audit.mjs --markdown` sur la base locale de développement (lecture seule). Il classe chaque fonction exposée par la famille de contrôle d'appelant que le texte SQL montre, directement ou à travers les fonctions appelées (profondeur " + MAX_DEPTH + "). C'est une aide à la revue : une famille repérée prouve qu'un contrôle existe, pas qu'il est suffisant.\n");
  out.push("## Pourquoi SECURITY DEFINER\n");
  out.push("Les tables métier sont fermées par RLS et n'accordent aucun droit d'écriture direct au rôle `authenticated`. Les mutations sensibles passent donc par des fonctions exposées qui s'exécutent avec les droits de leur propriétaire : elles font l'autorisation côté serveur (identité de la session, rôle, appartenance à l'organisation), écrivent dans une transaction, auditent et émettent l'événement sortant. Les fonctions de lecture du même type rendent des projections réduites (colonnes autorisées, périmètre de l'appelant) sans ouvrir la table. Les fonctions SECURITY INVOKER ne sont pas concernées ici : la RLS s'y applique à l'appelant.\n");
  out.push("## Synthèse\n");
  out.push(`- Fonctions exposées (schéma public, EXECUTE pour authenticated ou anon) : **${rows.length}**`);
  for (const label of PRIMARY.concat("AUCUN")) out.push(`  - famille principale ${label} : ${count((r) => r.family === label)}`);
  out.push(`- Écrivent directement (insert, update, delete, verrou) : ${count((r) => r.writes)}`);
  out.push(`- Sans \`search_path\` fixé : **${count((r) => !r.f.fixed_path)}**`);
  out.push(`- Exécutables par anon : ${count((r) => r.f.anon_exec)}`);
  out.push(`- Verrou ou écriture avant le premier contrôle d'appelant : **${count((r) => r.ordering)}**`);
  out.push(`- Sans contrôle d'appelant visible : **${count((r) => r.flagged)}**\n`);
  out.push("## Exceptions à justifier une par une\n");
  const exceptions = rows.filter((r) => r.flagged || r.ordering || !r.f.fixed_path || r.f.anon_exec);
  if (!exceptions.length) out.push("Aucune.\n");
  else {
    out.push("| Fonction | anon | Sans contrôle visible | Ordre | search_path fixé |");
    out.push("|---|---|---|---|---|");
    for (const r of exceptions) out.push(`| \`${r.f.name}\` | ${r.f.anon_exec ? "oui" : "non"} | ${r.flagged ? "oui" : "non"} | ${r.ordering ? "oui" : "non"} | ${r.f.fixed_path ? "oui" : "non"} |`);
    out.push("");
  }
  out.push("Justifications connues : `get_public_subscription_plans` et `get_prediagnostic_rules_v1` sont publiques par conception (catalogue des offres et règles de pré-diagnostic, aucune donnée de client) ; `prepare_current_auth_request_v1` est le crochet de pré-requête de l'API : il s'exécute pour toute requête, y compris anonyme, et refuse une session révoquée ou expirée ; `complete_diagnostic_session` est une pierre tombale qui refuse tout appel.\n");
  out.push("## Liste par famille\n");
  for (const label of PRIMARY.concat("AUCUN")) {
    const group = rows.filter((r) => r.family === label);
    if (!group.length) continue;
    out.push(`### ${label} (${group.length})\n`);
    out.push("| Fonction | Familles repérées | Écrit | anon |");
    out.push("|---|---|---|---|");
    for (const r of group) out.push(`| \`${r.f.name}\` | ${r.all.join(", ") || "—"} | ${r.writes ? "oui" : "non"} | ${r.f.anon_exec ? "oui" : "non"} |`);
    out.push("");
  }
  console.log(out.join("\n"));
} else if (asJson) {
  console.log(JSON.stringify({ exposed: exposed.length, ordering: ordering.map((f) => ({ name: f.name, args: f.args })), flagged: flagged.map((f) => ({ name: f.name, args: f.args, anon: f.anon_exec, actorParam: ACTOR_PARAM.test(f.args) })) }, null, 2));
} else {
  console.log(`SECURITY DEFINER exposées (public, authenticated ou anon) : ${exposed.length}`);
  console.log(`dont anon : ${exposed.filter((f) => f.anon_exec).length}`);
  console.log(`sans contrôle d'appelant visible (profondeur ${MAX_DEPTH}) : ${flagged.length}`);
  console.log(`verrou ou écriture avant le premier contrôle d'appelant : ${ordering.length}`);
  for (const f of ordering) console.log(`ORDRE ${f.name}(${f.args.length > 80 ? f.args.slice(0, 77) + "..." : f.args})`);
  for (const f of flagged) console.log(`${f.anon_exec ? "ANON " : "AUTH "}${ACTOR_PARAM.test(f.args) ? "ACTEUR " : "       "}${f.name}(${f.args.length > 80 ? f.args.slice(0, 77) + "..." : f.args})`);
}
