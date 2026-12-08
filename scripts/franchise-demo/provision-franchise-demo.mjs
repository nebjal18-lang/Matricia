/**
 * Compte démo « franchise active sans réseau », sur Supabase Docker local uniquement
 * (plan docs/refonte-espace-franchise/PLAN.md, phase 0.2).
 *
 * Refuse tout autre environnement : la configuration est relue depuis `supabase status`
 * et vérifiée par les garde-fous Docker du harnais P05.
 * Le mot de passe est généré et écrit dans scripts/franchise-demo/.auth/ (ignoré par Git) ;
 * il n'est jamais affiché. Le script est idempotent.
 *
 * Non créés ici : compte candidat et franchise avec réseau et revenus (jeux de données à
 * construire), franchise IT (DR-007 ouverte).
 */
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { loadSafeConfiguration } from "../p05-e2e/environment.mjs";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const root = resolve(scriptDirectory, "..", "..");
const requireFromWeb = createRequire(resolve(root, "apps", "web", "package.json"));
const { createClient } = requireFromWeb("@supabase/supabase-js");

const EMAIL = "demo.franchise.active@matricia.test";
const LIBRARY_CODE = "COM";
const TERRITORY = "DEMO_FRANCHISE_ACTIVE";

async function findUser(admin, email) {
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error("FRANCHISE_DEMO_LIST_USERS_FAILED");
    const found = data.users.find((user) => user.email?.toLowerCase() === email);
    if (found) return found;
    if (data.users.length < 200) return null;
  }
  return null;
}

const config = await loadSafeConfiguration(root);
if (!config.localDockerVerified || config.runtimeMode !== "isolated-local-docker") throw new Error("FRANCHISE_DEMO_LOCAL_DOCKER_REQUIRED");
const admin = createClient(config.supabaseUrl, config.serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const database = postgres(config.databaseUrl, { max: 1, onnotice: () => {} });
const secret = `${randomBytes(18).toString("base64url")}aA7!`;

try {
  let user = await findUser(admin, EMAIL);
  if (user) {
    const { error } = await admin.auth.admin.updateUserById(user.id, { password: secret, email_confirm: true });
    if (error) throw new Error("FRANCHISE_DEMO_UPDATE_USER_FAILED");
  } else {
    const { data, error } = await admin.auth.admin.createUser({ email: EMAIL, password: secret, email_confirm: true, user_metadata: { full_name: "Démo Franchise active" } });
    if (error || !data.user) throw new Error("FRANCHISE_DEMO_CREATE_USER_FAILED");
    user = data.user;
  }

  const [existing] = await database`select f.id from public.franchises f where f.territory_code=${TERRITORY} limit 1`;
  if (!existing) {
    const [library] = await database`select id from public.catalog_libraries where code=${LIBRARY_CODE} and status='PUBLISHED'`;
    const [rule] = await database`select id,entry_fee_minor,franchisee_share_bps,neoxa_share_bps,matricia_share_bps,distribution_basis
      from public.franchise_economic_rule_versions
      where franchise_type='STANDARD' and status='ACTIVE' and effective_from<=current_date and (effective_to is null or effective_to>=current_date)
      order by version desc limit 1`;
    if (!library || !rule) throw new Error("FRANCHISE_DEMO_REFERENCE_DATA_MISSING");
    const organizationId = randomUUID(), membershipId = randomUUID(), franchiseId = randomUUID(), territoryVersionId = randomUUID(), mandateVersionId = randomUUID();
    const contentHash = createHash("sha256").update(`${TERRITORY}:mandate`).digest("hex");
    const entryFeeMode = BigInt(rule.entry_fee_minor) === 0n ? "EXEMPT" : "UPFRONT";
    await database.begin(async (tx) => {
      await tx`insert into public.organizations(id,legal_name,display_name,status,created_by) values(${organizationId}::uuid,'Démo Franchise active','Démo Franchise active','ACTIVE',${user.id}::uuid)`;
      await tx`insert into public.organization_memberships(id,organization_id,user_id,status,activated_at) values(${membershipId}::uuid,${organizationId}::uuid,${user.id}::uuid,'ACTIVE',clock_timestamp())`;
      await tx`insert into public.franchises(id,library_id,operator_organization_id,franchise_type,operator_code,territory_code,status,created_by)
        values(${franchiseId}::uuid,${library.id}::uuid,${organizationId}::uuid,'STANDARD','FRANCHISEE',${TERRITORY},'CONTRACT_PENDING',${user.id}::uuid)`;
      await tx`insert into public.franchise_territory_versions(id,franchise_id,version,territory_code,name_fr,name_ar,scope_snapshot,effective_from,content_hash,created_by)
        values(${territoryVersionId}::uuid,${franchiseId}::uuid,1,${TERRITORY},'Territoire démo','نطاق تجريبي','{"fixture":"FRANCHISE_DEMO"}'::jsonb,clock_timestamp(),${contentHash},${user.id}::uuid)`;
      await tx`insert into public.franchise_mandate_versions(
          id,franchise_id,territory_version_id,economic_rule_version_id,version,mandate_status,
          rights_snapshot,obligations_snapshot,contract_snapshot,entry_fee_minor,entry_fee_mode,
          entry_fee_term_months,franchisee_share_bps,neoxa_share_bps,matricia_share_bps,
          distribution_basis,effective_from,content_hash,created_by)
        values(${mandateVersionId}::uuid,${franchiseId}::uuid,${territoryVersionId}::uuid,${rule.id}::uuid,1,'ACTIVE',
          '{"fixture":"FRANCHISE_DEMO"}'::jsonb,'{"fixture":"FRANCHISE_DEMO"}'::jsonb,
          '{"classification":"NON_CONTRACTUAL_DEMO","fixture":"FRANCHISE_DEMO"}'::jsonb,
          ${rule.entry_fee_minor},${entryFeeMode},0,${rule.franchisee_share_bps},${rule.neoxa_share_bps},${rule.matricia_share_bps},${rule.distribution_basis},
          clock_timestamp(),${contentHash},${user.id}::uuid)`;
      await tx`update public.franchises set status='ACTIVE',current_mandate_version_id=${mandateVersionId}::uuid,updated_at=clock_timestamp(),row_version=row_version+1 where id=${franchiseId}::uuid`;
      await tx`insert into public.organization_member_roles(membership_id,role_code,franchise_id,granted_by) values(${membershipId}::uuid,'FRANCHISE_OWNER',${franchiseId}::uuid,${user.id}::uuid)`;
      await tx`insert into public.catalog_library_mandates(library_id,organization_id,status,valid_from,policy_version,created_by) values(${library.id}::uuid,${organizationId}::uuid,'ACTIVE',clock_timestamp(),1,${user.id}::uuid)`;
    });
  }

  const authDirectory = resolve(scriptDirectory, ".auth");
  await mkdir(authDirectory, { recursive: true });
  await writeFile(resolve(authDirectory, "accounts.json"), JSON.stringify([{ email: EMAIL, password: secret, profile: "FRANCHISE_ACTIVE_NO_NETWORK" }], null, 2), { mode: 0o600 });
  console.log("FRANCHISE_DEMO_OK 1 compte : FRANCHISE_ACTIVE_NO_NETWORK (identifiants dans scripts/franchise-demo/.auth/accounts.json)");
} finally {
  await database.end({ timeout: 5 });
}
