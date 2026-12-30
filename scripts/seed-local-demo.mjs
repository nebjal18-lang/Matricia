// The four demo accounts behind the quick-login buttons, for the local Docker database only.
// Safe to run again. An existing account that is not tagged as demo is never modified.
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { seedLocalDemoJourney } from "./seed-local-demo-journey.mjs";
import { seedLocalDemoRecords } from "./seed-local-demo-records.mjs";
import { seedLocalDemoDiagnostics } from "./seed-local-demo-diagnostics.mjs";
import { seedLocalDemoProvider } from "./seed-local-demo-provider.mjs";
import { seedLocalDemoAdmin } from "./seed-local-demo-admin.mjs";
import { seedLocalDemoFranchise } from "./seed-local-demo-franchise.mjs";

const requireFromRoot = createRequire(resolve(import.meta.dirname, "..", "package.json"));
const requireFromWeb = createRequire(resolve(import.meta.dirname, "..", "apps", "web", "package.json"));

const personas = [
  { persona: "client", email: "demo.client@matricia.test", label: "Client · Démo Matricia" },
  { persona: "provider", email: "demo.prestataire@matricia.test", label: "Sous-traitant · Démo Matricia" },
  // Franchise and admin get their role from the application itself on first click.
  { persona: "franchise", email: "demo.franchise@matricia.test", label: "Franchisé · Démo Matricia" },
  { persona: "admin", email: "demo.admin@matricia.test", label: "Admin · Démo Matricia" },
];

function uuid(seed) {
  const hex = createHash("sha256").update(`LOCAL_DEMO_V1:${seed}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const isLocal = (value) => Boolean(value) && ["127.0.0.1", "localhost", "[::1]"].includes(new URL(value).hostname);

// Two things a freshly migrated local database lacks for the admin and franchise buttons.
async function prepareLocalDatabase(databaseUrl, ownerId, upload) {
  const sql = requireFromRoot("postgres")(databaseUrl, { max: 1, onnotice: () => {} });
  try {
    // Same binding as scripts/start-local-supabase.sh: only when still unconfigured.
    await sql`update private.admin_execution_environment_v1
      set environment='DEVELOPMENT', configured_at=clock_timestamp(), configuration_reference='LOCAL_DOCKER_BOOTSTRAP'
      where singleton and environment is null`;
    // The demo franchise needs one of these libraries. An imported catalogue is left as it is.
    const [existing] = await sql`select 1 from public.catalog_libraries
      where code in ('COM','ACC','SALES') and status not in ('RETIRED','ARCHIVED') limit 1`;
    if (!existing) {
      const stewardId = uuid("catalog-steward:org");
      await sql`insert into public.organizations(id, legal_name, display_name, status, created_by)
        values (${stewardId}::uuid, 'Référentiel Démo Matricia', 'Référentiel · Démo Matricia', 'ACTIVE', ${ownerId}::uuid)
        on conflict (id) do nothing`;
      await sql`insert into public.catalog_libraries(code, slug, status, steward_organization_id, created_by)
        values ('COM', 'com', 'DRAFT', ${stewardId}::uuid, ${ownerId}::uuid)`;
    }
    // Demo activity is a convenience: without it the buttons still work, on empty spaces.
    const people = { clientEmail: personas[0].email, providerEmail: personas[1].email, franchiseEmail: personas[2].email, adminEmail: personas[3].email, upload };
    for (const [name, seed] of [
      ["parcours client", seedLocalDemoJourney],
      ["documents et paiements", seedLocalDemoRecords],
      ["diagnostics", seedLocalDemoDiagnostics],
      ["sous-traitant", seedLocalDemoProvider],
      ["franchisé", seedLocalDemoFranchise],
      ["administration", seedLocalDemoAdmin],
    ]) await seed(sql, people).catch((error) => console.warn(`Données de démonstration non ajoutées (${name}) : ${error.message}`));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export async function seedLocalDemoAccounts({ url, serviceRoleKey, databaseUrl }) {
  if (!isLocal(url) || !isLocal(databaseUrl)) throw new Error("base non locale");
  const { createClient } = requireFromWeb("@supabase/supabase-js");
  const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const fail = (step, persona) => { throw new Error(`${step} (${persona})`); };

  let adminUserId;
  for (const { persona, email, label } of personas) {
    let user;
    for (let page = 1; !user; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) fail("lecture des comptes", persona);
      user = data.users.find((candidate) => candidate.email?.toLowerCase() === email);
      if (data.users.length < 200) break;
    }
    if (user && (user.app_metadata?.matricia_demo !== true || user.app_metadata?.demo_persona !== persona)) {
      fail("un compte non démo utilise déjà cette adresse", persona);
    }
    // The regional SQL function requires the territory and slot on the account.
    const linked = persona === "client" || persona === "provider";
    const appMetadata = { matricia_demo: true, demo_persona: persona, ...(linked ? { demo_territory: "SOUSS", demo_slot: "GLOBAL" } : {}) };
    if (!user) {
      const { data, error } = await admin.auth.admin.createUser({
        id: uuid(`${persona}:user`),
        email,
        email_confirm: true,
        user_metadata: { full_name: label, preferred_locale: "fr-MA" },
        app_metadata: appMetadata,
      });
      if (error) fail("création du compte", persona);
      user = data.user;
    }
    if (persona === "admin") adminUserId = user.id;
    if (linked) {
      const updated = await admin.auth.admin.updateUserById(user.id, { app_metadata: appMetadata });
      if (updated.error) fail("mise à jour du compte", persona);
      const { error } = await admin.rpc("ensure_demo_regional_actor_v1", {
        p_user_id: user.id,
        p_organization_id: uuid(`${persona}:org`),
        p_membership_id: uuid(`${persona}:membership`),
        p_persona: persona,
        p_territory_code: "SOUSS",
        p_slot: "GLOBAL",
        p_email: email,
        p_display_name: label,
      });
      if (error) fail("rattachement à l'organisation", persona);
    }
  }
  await prepareLocalDatabase(databaseUrl, adminUserId, async (path, bytes, contentType, bucket = "client-compliance") => {
    const { error } = await admin.storage.from(bucket).upload(path, bytes, { contentType, upsert: true });
    if (error) throw new Error(`dépôt d'un fichier de démonstration : ${error.message}`);
  });
}
