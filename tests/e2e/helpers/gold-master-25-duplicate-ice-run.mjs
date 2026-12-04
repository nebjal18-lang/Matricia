import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadSafeConfiguration } from '../../../scripts/p05-e2e/environment.mjs';
import { elevateToAal2, provision, toPlaywrightState } from '../../../scripts/p05-e2e/provision.mjs';
import { buildChildEnvironment, validateFreshManifest } from '../../../scripts/p05-e2e/security.mjs';
import { runSecuredBrowserSuite, writeLocalSuiteEvidence } from './secured-browser-runner.mjs';

const root = resolve(import.meta.dirname, '..', '..', '..');
const directory = resolve(root, 'artifacts', 'test-results', `.gold-master-25-${randomUUID()}`);
let fixture, config, summary, failure, proof, stage = 'configuration', cleanupVerified = true;
try {
  config = await loadSafeConfiguration(root);
  if (config.runtimeMode !== 'isolated-local-docker' || !config.localDockerVerified) throw new Error('LOCAL_DOCKER_REQUIRED');
  fixture = await provision();
  await validateFreshManifest(fixture.manifest, config);
  await mkdir(directory, { recursive: false, mode: 0o700 });
  const ice = String(BigInt(`0x${randomUUID().replaceAll('-', '')}`) % 1000000000000000n).padStart(15, '0');
  const organizationName = `GM25 local ${fixture.manifest.runId}`;
  stage = 'native-owner-passport';
  const created = await fixture.sessions.clientA.client.rpc('create_or_request_organization', {
    p_legal_name: organizationName,
    p_display_name: organizationName,
    p_ice: ice,
    p_owner_role: 'CLIENT_OWNER',
    p_idempotency_key: randomUUID(),
  });
  assert.equal(created.error, null);
  assert.equal(created.data?.outcome, 'ORGANIZATION_CREATED');
  const organizationId = created.data.organization_id;
  fixture.resources.organizationIds.push(organizationId);
  const requesterId = (await fixture.sessions.clientB.client.auth.getUser()).data.user?.id;
  assert.ok(requesterId && fixture.resources.userIds.includes(requesterId));
  const before = await fixture.resources.database`select count(*)::integer n from public.organization_memberships where organization_id=${organizationId}::uuid and user_id=${requesterId}::uuid and status='ACTIVE'`;
  assert.equal(before[0].n, 0);
  await elevateToAal2(fixture.sessions.clientA);
  await elevateToAal2(fixture.sessions.clientB);
  const ownerState = resolve(directory, 'owner.json');
  const requesterState = resolve(directory, 'requester.json');
  await writeFile(ownerState, JSON.stringify(toPlaywrightState(fixture.sessions.clientA.cookies, config.baseUrl)), { mode: 0o600 });
  await writeFile(requesterState, JSON.stringify(toPlaywrightState(fixture.sessions.clientB.cookies, config.baseUrl)), { mode: 0o600 });
  const manifestPath = resolve(directory, 'manifest.json');
  await writeFile(manifestPath, JSON.stringify({ organizationId, organizationName, ice, ownerState, requesterState }), { mode: 0o600 });
  stage = 'browser-request-owner-decision';
  summary = await runSecuredBrowserSuite({
    root, config,
    environment: buildChildEnvironment(process.env, { E2E_BASE_URL: config.baseUrl, E2E_GM25_MANIFEST: manifestPath }),
    specifications: ['tests/e2e/gold-master-25-duplicate-ice.spec.ts'],
    output: resolve(directory, 'browser'), expectedTests: 1, projects: ['chromium-desktop'],
  });
  stage = 'native-membership-and-audit';
  const [state] = await fixture.resources.database`select
    (select count(*)::integer from public.organization_identifiers where identifier_type='ICE' and normalized_value=${ice} and is_active) as active_passports,
    (select array_agg(role.role_code order by role.role_code) from public.organization_member_roles role join public.organization_memberships member on member.id=role.membership_id where member.organization_id=${organizationId}::uuid and member.user_id=${requesterId}::uuid and member.status='ACTIVE' and role.revoked_at is null) as granted_roles,
    (select count(*)::integer from public.organization_join_requests join public.organization_access_requests access on access.id=access_request_id where access.organization_id=${organizationId}::uuid and public.organization_join_requests.requester_user_id=${requesterId}::uuid) as requests,
    (select count(*)::integer from public.audit_events where organization_id=${organizationId}::uuid and action='organization.join.decided') as decisions_audited,
    (select count(*)::integer from public.event_outbox where organization_id=${organizationId}::uuid and event_type='OrganizationJoinDecidedV1') as decisions_outbox`;
  assert.equal(state.active_passports, 1);
  assert.deepEqual(state.granted_roles, ['CLIENT_VIEWER']);
  assert.equal(state.requests, 1);
  assert.equal(state.decisions_audited, 1);
  assert.equal(state.decisions_outbox, 1);
  proof = { activePassports: 1, requesterMembershipBeforeDecision: 0, approvedRequests: 1, grantedRoles: ['CLIENT_VIEWER'], ownerDecisionAudit: 1, ownerDecisionOutbox: 1, realGoTrueAal2Actors: 2, browserFlowFrMobileArDesktop: true };
} catch (error) { failure = error; summary ??= error.browserSummary; }
finally {
  if (fixture) try { await fixture.cleanup(); } catch (error) { cleanupVerified = false; failure ??= error; }
  try { await rm(directory, { recursive: true, force: true }); } catch (error) { cleanupVerified = false; failure ??= error; }
  try { await rm(resolve(root, 'scripts', 'p05-e2e', '.auth'), { recursive: true, force: true }); } catch (error) { cleanupVerified = false; failure ??= error; }
}
await writeLocalSuiteEvidence({ root, suite: 'gold-master-25-duplicate-ice', config, summary, failure, cleanupVerified, proof: { ...proof, stage } });
if (failure) { console.error('GM25_LOCAL_E2E_FAILED'); process.exitCode = 1; }
else console.log('GM25_LOCAL_E2E_PASSED');
