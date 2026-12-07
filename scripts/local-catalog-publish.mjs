// Local-only: publishes the seeded DRAFT catalogue libraries of the local Docker
// Supabase through the governed chain (never a status update by SQL):
//   publisher A submits every release item version (submit_catalog_change /
//   submit_franchise_catalog_service), independent reviewer B approves each one with
//   decide_catalog_editorial_review (AR translation confirmation included), A submits
//   the release, B approves it when sensitive and schedules it, then the trusted
//   publication port (service role) claims and completes it.
// The two publishers are temporary local fixtures: MATRICIA_ADMIN granted by SQL,
// native magic-link + TOTP (aal2) sessions, roles removed and accounts banned at the end.
// The AR translation confirmation is a LOCAL TEST attestation only; production
// publication must be reviewed by real people in the administration.
// Usage: corepack pnpm --use-node-version=22.23.5 exec node scripts/local-catalog-publish.mjs [--library IT]
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import postgres from 'postgres';
import { parseEnv } from './p05-e2e/environment.mjs';
import { totp } from './p05-e2e/totp.mjs';

if (process.versions.node.split('.')[0] !== '22') throw new Error('LOCAL_CATALOG_PUBLISH_REQUIRES_NODE_22');
const root = resolve(import.meta.dirname, '..');
const execute = promisify(execFile);
const { createClient } = createRequire(resolve(root, 'apps/web/package.json'))('@supabase/supabase-js');
const loopback = (host) => ['localhost', '127.0.0.1', '[::1]'].includes(host);
const only = (() => { const index = process.argv.indexOf('--library'); return index > 0 ? process.argv[index + 1]?.toUpperCase() : undefined; })();
assert.ok(!only || /^[A-Z][A-Z0-9_-]{1,31}$/u.test(only), 'LOCAL_CATALOG_PUBLISH_LIBRARY_INVALID');

for (const role of ['db', 'kong', 'auth']) {
  const { stdout } = await execute('docker', ['inspect', '--format', '{{json .State.Running}}|{{index .Config.Labels "com.supabase.cli.project"}}', `supabase_${role}_Matricia`], { timeout: 10_000 });
  assert.equal(stdout.trim(), 'true|Matricia', 'LOCAL_CATALOG_PUBLISH_LOCAL_DOCKER_REQUIRED');
}
const { stdout } = await execute(process.execPath, [resolve(root, 'node_modules/supabase/dist/supabase.js'), 'status', '-o', 'env'], { cwd: root, windowsHide: true, timeout: 60_000, maxBuffer: 64_000 });
const status = parseEnv(stdout);
const api = new URL(status.API_URL), database = new URL(status.DB_URL);
assert.ok(api.protocol === 'http:' && loopback(api.hostname) && api.port === '54321', 'LOCAL_CATALOG_PUBLISH_API_NOT_LOCAL');
assert.ok(database.protocol === 'postgresql:' && loopback(database.hostname) && database.port === '54322', 'LOCAL_CATALOG_PUBLISH_DB_NOT_LOCAL');
const publishable = status.PUBLISHABLE_KEY || status.ANON_KEY, serviceKey = status.SERVICE_ROLE_KEY;
assert.ok(publishable && serviceKey, 'LOCAL_CATALOG_PUBLISH_KEYS_MISSING');

const sql = postgres(database.toString(), { max: 2, onnotice: () => undefined });
const service = createClient(api.origin, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const run = randomBytes(4).toString('hex');
const users = [];
const summary = [];

async function publisher(label) {
  const email = `catalog-publisher-${label}-${run}@example.invalid`;
  const created = await service.auth.admin.createUser({ email, email_confirm: true, app_metadata: { p05_e2e_fixture: true } });
  assert.equal(created.error, null, 'PUBLISHER_CREATE_FAILED');
  const id = created.data.user.id;
  users.push(id);
  await sql`insert into public.platform_user_roles(user_id,role_code)values(${id}::uuid,'MATRICIA_ADMIN')`;
  const link = await service.auth.admin.generateLink({ type: 'magiclink', email });
  const client = createClient(api.origin, publishable, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  assert.equal((await client.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: 'magiclink' })).error, null, 'PUBLISHER_SIGN_IN_FAILED');
  const enrolled = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: `catalog-${randomUUID()}` });
  assert.equal(enrolled.error, null, 'PUBLISHER_TOTP_ENROLL_FAILED');
  let verified = false;
  for (const offset of [0, -30_000, 30_000]) if (!verified) verified = !(await client.auth.mfa.challengeAndVerify({ factorId: enrolled.data.id, code: totp(enrolled.data.totp.secret, Date.now() + offset) })).error;
  assert.ok(verified, 'PUBLISHER_TOTP_VERIFY_FAILED');
  return { id, client };
}

async function call(client, name, args) {
  const result = await client.rpc(name, args);
  if (result.error) throw new Error(`${name}:${result.error.code}:${result.error.message}`);
  return result.data;
}

const tables = {
  LIBRARY: { identity: 'catalog_libraries', version: 'catalog_library_versions', key: 'library_id' },
  CATEGORY: { identity: 'catalog_categories', version: 'catalog_category_versions', key: 'category_id' },
  SUBCATEGORY: { identity: 'catalog_subcategories', version: 'catalog_subcategory_versions', key: 'subcategory_id' },
  SERVICE: { identity: 'catalog_services', version: 'catalog_service_versions', key: 'service_id' },
  SERVICE_SUBCATEGORY_LINK: { identity: 'catalog_service_subcategory_links', version: 'catalog_service_subcategory_link_versions', key: 'link_id' },
};
const order = ['LIBRARY', 'CATEGORY', 'SUBCATEGORY', 'SERVICE', 'SERVICE_SUBCATEGORY_LINK'];

async function versionState(type, objectId, versionId) {
  const t = tables[type];
  const [row] = await sql`select i.row_version identity_row_version, v.row_version version_row_version, v.status from ${sql('public.' + t.identity)} i join ${sql('public.' + t.version)} v on v.${sql(t.key)}=i.id where i.id=${objectId}::uuid and v.id=${versionId}::uuid`;
  assert.ok(row, `CATALOG_ITEM_NOT_FOUND:${type}:${versionId}`);
  return row;
}

async function approve(reviewer, versionId, reason) {
  const [request] = await sql`select id::text, row_version from public.catalog_change_requests where target_version_id=${versionId}::uuid and status='IN_REVIEW' order by requested_at desc limit 1`;
  assert.ok(request, `CATALOG_CHANGE_REQUEST_MISSING:${versionId}`);
  await call(reviewer.client, 'decide_catalog_editorial_review', { p_change_request_id: request.id, p_decision: 'APPROVE', p_reason: reason, p_expected_row_version: request.row_version, p_translation_confirmed: true, p_idempotency_key: `local-catalog-approve-${request.id}` });
}

try {
  const [environment] = await sql`select environment from private.admin_execution_environment_v1 where singleton`;
  assert.equal(environment?.environment, 'DEVELOPMENT', 'LOCAL_CATALOG_PUBLISH_DEVELOPMENT_DATABASE_REQUIRED');
  const releases = await sql`select r.id::text, r.row_version, l.code from public.catalog_releases r join public.catalog_libraries l on l.id=r.library_id
    where r.status='DRAFT' and l.status in ('DRAFT','IN_REVIEW','APPROVED') and l.code !~ '^(E2E|LOT)' and (${only ?? null}::text is null or l.code=${only ?? null}) order by l.code`;
  const questionnaires = await sql`select v.id::text version_id, v.questionnaire_id::text, v.status, l.code from public.questionnaire_versions v join public.questionnaires q on q.id=v.questionnaire_id and q.current_draft_version_id=v.id
    join public.catalog_libraries l on l.id=v.library_id where v.status in ('DRAFT','CENTRAL_REVIEW','APPROVED') and l.code !~ '^(E2E|LOT)' and (${only ?? null}::text is null or l.code=${only ?? null}) order by l.code, v.audience, q.code`;
  assert.ok(releases.length + questionnaires.length > 0, 'LOCAL_CATALOG_PUBLISH_NOTHING_IN_DRAFT');
  const a = await publisher('a'), b = await publisher('b');
  for (const release of releases) {
    const items = await sql`select object_type, object_id::text, version_id::text from public.catalog_release_items where release_id=${release.id}::uuid`;
    items.sort((x, y) => order.indexOf(x.object_type) - order.indexOf(y.object_type));
    let approved = 0;
    for (const item of items) {
      if (item.object_type === 'SERVICE_SUBCATEGORY_LINK') continue;
      const state = await versionState(item.object_type, item.object_id, item.version_id);
      if (state.status === 'DRAFT') {
        const args = { p_expected_identity_row_version: state.identity_row_version, p_expected_version_row_version: state.version_row_version, p_idempotency_key: `local-catalog-submit-${item.version_id}` };
        if (item.object_type === 'SERVICE') await call(a.client, 'submit_franchise_catalog_service', { p_service_id: item.object_id, p_version_id: item.version_id, ...args });
        else await call(a.client, 'submit_catalog_change', { p_object_type: item.object_type, p_object_id: item.object_id, p_version_id: item.version_id, ...args });
      }
      if (state.status === 'DRAFT' || state.status === 'IN_REVIEW') { await approve(b, item.version_id, `Revue indépendante locale ${release.code} (test, non production)`); approved += 1; }
    }
    const [draft] = await sql`select row_version from public.catalog_releases where id=${release.id}::uuid`;
    const submitted = await call(a.client, 'submit_catalog_release', { p_release_id: release.id, p_expected_row_version: draft.row_version, p_idempotency_key: `local-catalog-release-submit-${release.id}` });
    if (submitted.status === 'IN_REVIEW') await approve(b, release.id, `Revue indépendante locale de la publication ${release.code} (test, non production)`);
    const [ready] = await sql`select row_version, snapshot_hash, status from public.catalog_releases where id=${release.id}::uuid`;
    assert.equal(ready.status, 'APPROVED', `CATALOG_RELEASE_NOT_APPROVED:${release.code}`);
    await call(b.client, 'schedule_reviewed_catalog_release', { p_release_id: release.id, p_expected_row_version: ready.row_version, p_expected_snapshot_hash: ready.snapshot_hash, p_effective_from: new Date().toISOString(), p_effective_until: null, p_idempotency_key: `local-catalog-release-schedule-${release.id}` });
    const claim = await call(service, 'claim_catalog_release', { p_worker_id: randomUUID(), p_release_id: release.id, p_lease_seconds: 300 });
    assert.ok(claim?.lease_token, `CATALOG_RELEASE_CLAIM_FAILED:${release.code}`);
    await call(service, 'complete_catalog_release_publish', { p_release_id: release.id, p_lease_token: claim.lease_token, p_expected_row_version: claim.release_row_version, p_correlation_id: randomUUID() });
    const [done] = await sql`select r.status release_status, l.status library_status from public.catalog_releases r join public.catalog_libraries l on l.id=r.library_id where r.id=${release.id}::uuid`;
    summary.push({ library: release.code, approvedVersions: approved, release: done.release_status, library_status: done.library_status });
    console.log(JSON.stringify(summary.at(-1)));
  }
  // Questionnaires (with their questions and rules): A submits the bundle, B reviews it
  // (decide_franchise_questionnaire_bundle publishes the reviewed questions and rules),
  // then the approved questionnaire version is published. Libraries must be published first.
  const published = new Map(), invalid = new Map();
  for (const item of questionnaires) {
    const [library] = await sql`select status from public.catalog_libraries where code=${item.code}`;
    if (library.status !== 'PUBLISHED') continue;
    // The product refuses a bundle whose questions fail private.is_valid_question_metadata:
    // such questionnaires stay unpublished and are reported, never forced.
    const [check] = await sql`select count(*)::int bad from public.questionnaire_version_questions x join public.question_versions q on q.id=x.question_version_id where x.questionnaire_version_id=${item.version_id}::uuid and not private.is_valid_question_metadata(q)`;
    if (check.bad > 0) { invalid.set(item.code, (invalid.get(item.code) ?? 0) + 1); continue; }
    let [state] = await sql`select q.row_version identity_row_version, v.row_version version_row_version, v.status from public.questionnaires q join public.questionnaire_versions v on v.questionnaire_id=q.id where v.id=${item.version_id}::uuid`;
    if (state.status === 'DRAFT') await call(a.client, 'submit_franchise_catalog_questionnaire', { p_questionnaire_id: item.questionnaire_id, p_version_id: item.version_id, p_expected_identity_row_version: state.identity_row_version, p_expected_version_row_version: state.version_row_version, p_idempotency_key: `local-questionnaire-submit-${item.version_id}` });
    if (state.status === 'DRAFT' || state.status === 'CENTRAL_REVIEW') {
      const [request] = await sql`select id::text, row_version from public.catalog_change_requests where target_type='QUESTIONNAIRE' and target_version_id=${item.version_id}::uuid and status='IN_REVIEW' order by requested_at desc limit 1`;
      assert.ok(request, `QUESTIONNAIRE_CHANGE_REQUEST_MISSING:${item.version_id}`);
      await call(b.client, 'decide_franchise_questionnaire_bundle', { p_change_request_id: request.id, p_decision: 'APPROVE', p_reason: `Revue indépendante locale du questionnaire ${item.code} (test, non production)`, p_expected_row_version: request.row_version, p_translation_confirmed: true, p_idempotency_key: `local-questionnaire-review-${request.id}` });
    }
    [state] = await sql`select v.row_version version_row_version, v.status from public.questionnaire_versions v where v.id=${item.version_id}::uuid`;
    assert.equal(state.status, 'APPROVED', `QUESTIONNAIRE_NOT_APPROVED:${item.version_id}`);
    await call(b.client, 'publish_questionnaire_version', { p_questionnaire_version_id: item.version_id, p_expected_row_version: state.version_row_version, p_idempotency_key: `local-questionnaire-publish-${item.version_id}`, p_correlation_id: randomUUID() });
    published.set(item.code, (published.get(item.code) ?? 0) + 1);
  }
  for (const code of new Set([...published.keys(), ...invalid.keys()])) console.log(JSON.stringify({ library: code, questionnairesPublished: published.get(code) ?? 0, questionnairesBlockedByInvalidQuestions: invalid.get(code) ?? 0 }));
} finally {
  if (users.length) await sql`delete from public.platform_user_roles where user_id=any(${users}::uuid[])`;
  for (const id of users) await service.auth.admin.updateUserById(id, { ban_duration: '876000h', app_metadata: { p05_e2e_fixture: true, p05_e2e_neutralized: true } });
  await sql.end();
}
