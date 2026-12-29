// Local-only runner for tests/e2e/franchise-full-cycle.spec.ts.
// Own Next dev server on port 5190 (5173 stays reserved for the final audit),
// local Docker Supabase only, DEMO payment mode, ephemeral secrets.
// E-mail defaults to DEMO. FULL_CYCLE_REAL_EMAIL=1 opts in to real Resend delivery:
// RESEND_API_KEY / RESEND_FROM_EMAIL come only from the operator's own shell
// environment (never from the repository), and the recipient allowlist is limited
// to the exact sub-addressed test mailboxes of this run.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { connect } from 'node:net';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import { parseEnv } from '../../../scripts/p05-e2e/environment.mjs';

const root = resolve(import.meta.dirname, '../../..');
const port = 5190;
// FULL_CYCLE_SPEC picks another spec that needs the same local identities (closed list).
const specs = ['tests/e2e/franchise-full-cycle.spec.ts', 'tests/e2e/prediagnostic-save.spec.ts', 'tests/e2e/prediagnostic-rules-admin.spec.ts', 'tests/e2e/core-pot-screen.spec.ts', 'tests/e2e/contract-conditions.spec.ts', 'tests/e2e/provider-vat-status.spec.ts'];
const spec = process.env.FULL_CYCLE_SPEC ?? specs[0];
assert.ok(specs.includes(spec), 'FULL_CYCLE_SPEC_INVALID');
const baseUrl = `http://localhost:${port}`;
const loopback = (host) => ['localhost', '127.0.0.1', '[::1]'].includes(host);
const execute = promisify(execFile);

function exactLocal(value, protocol, expectedPort) {
  const url = new URL(value);
  assert.ok(url.protocol === protocol && loopback(url.hostname) && url.port === expectedPort, 'FULL_CYCLE_ENDPOINT_NOT_LOCAL');
  return url;
}

async function portFree() {
  return new Promise((done) => {
    const socket = connect({ host: '127.0.0.1', port });
    socket.once('connect', () => { socket.destroy(); done(false); });
    socket.once('error', () => { socket.destroy(); done(true); });
  });
}

async function localConfiguration() {
  for (const role of ['db', 'kong', 'auth', 'inbucket']) {
    const { stdout } = await execute('docker', ['inspect', '--format', '{{json .State.Running}}|{{index .Config.Labels "com.supabase.cli.project"}}', `supabase_${role}_Matricia`], { timeout: 10_000 });
    assert.equal(stdout.trim(), 'true|Matricia', 'FULL_CYCLE_LOCAL_DOCKER_REQUIRED');
  }
  const { stdout } = await execute(process.execPath, [resolve(root, 'node_modules/supabase/dist/supabase.js'), 'status', '-o', 'env'], { cwd: root, windowsHide: true, timeout: 60_000, maxBuffer: 64_000 });
  const status = parseEnv(stdout);
  const supabaseUrl = exactLocal(status.API_URL, 'http:', '54321').origin;
  const databaseUrl = exactLocal(status.DB_URL, 'postgresql:', '54322').toString();
  const publishableKey = status.PUBLISHABLE_KEY || status.ANON_KEY;
  const serviceRoleKey = status.SERVICE_ROLE_KEY;
  assert.ok(publishableKey && serviceRoleKey, 'FULL_CYCLE_LOCAL_KEYS_MISSING');
  return { supabaseUrl, databaseUrl, publishableKey, serviceRoleKey };
}

const local = await localConfiguration();
assert.equal(await portFree(), true, 'FULL_CYCLE_PORT_5190_IN_USE');
const secrets = { APP_ENCRYPTION_KEY: randomBytes(32).toString('hex'), CRON_SECRET: randomBytes(32).toString('base64url'), INTERNAL_WEBHOOK_SECRET: randomBytes(32).toString('base64url') };
const runId = randomBytes(5).toString('hex');
const inviteeMailbox = (process.env.FULL_CYCLE_INVITEE_EMAIL ?? 'nebjal18@gmail.com').trim().toLowerCase();
assert.match(inviteeMailbox, /^[a-z0-9._-]+@[a-z0-9.-]+.[a-z]{2,}$/u, 'FULL_CYCLE_INVITEE_EMAIL_INVALID');
const realEmail = process.env.FULL_CYCLE_REAL_EMAIL === '1';
function emailEnvironment() {
  if (!realEmail) return { EMAIL_DELIVERY_MODE: 'DEMO', EMAIL_LIVE_DELIVERY_ENABLED: 'false', RESEND_API_KEY: '', EMAIL_PROVIDER_TOKEN: '', EMAIL_RECIPIENT_ALLOWLIST: '' };
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? '';
  const from = process.env.RESEND_FROM_EMAIL?.trim() ?? '';
  assert.ok(apiKey.length >= 24 && /^[^@s]+@[^@s]+.[a-z]{2,}$/iu.test(from), 'FULL_CYCLE_REAL_EMAIL_REQUIRES_RESEND_API_KEY_AND_RESEND_FROM_EMAIL_IN_SHELL');
  const [local, domain] = inviteeMailbox.split('@');
  const allowlist = ['candidate', 'provider1', 'provider2', 'client1', 'client2'].map((role) => `${local}+ffc-${runId}-${role}@${domain}`).join(',');
  return { EMAIL_DELIVERY_MODE: 'EXTERNAL', EMAIL_LIVE_DELIVERY_ENABLED: 'true', RESEND_API_KEY: apiKey, RESEND_FROM_EMAIL: from,
    RESEND_FROM_NAME: process.env.RESEND_FROM_NAME?.trim() || 'Matricia (test local)', EMAIL_PROVIDER_TOKEN: '', EMAIL_RECIPIENT_ALLOWLIST: allowlist };
}
// Network invitation e-mails carry a link and the consumer refuses a non-https origin.
// DEMO (nothing is sent): links use https://localhost:<port> so the governed Outbox
// consumer records the DEMO delivery; the test itself opens the page over http.
// Real e-mail: links must reach the recipient, so only an explicit https tunnel to this
// port (FULL_CYCLE_PUBLIC_ORIGIN) enables network invitation delivery.
function publicOrigin() {
  const value = process.env.FULL_CYCLE_PUBLIC_ORIGIN?.trim();
  if (!value) return realEmail ? baseUrl : `https://localhost:${port}`;
  const url = new URL(value);
  assert.ok(url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/' && !url.search, 'FULL_CYCLE_PUBLIC_ORIGIN_INVALID');
  return url.origin;
}
const appOrigin = publicOrigin();
const supabaseEnv = {
  NEXT_PUBLIC_SUPABASE_URL: local.supabaseUrl, SUPABASE_URL: local.supabaseUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.publishableKey, NEXT_PUBLIC_SUPABASE_ANON_KEY: local.publishableKey, SUPABASE_ANON_KEY: local.publishableKey,
  SUPABASE_SERVICE_ROLE_KEY: local.serviceRoleKey, DIRECT_URL: local.databaseUrl, DATABASE_URL: local.databaseUrl, SUPABASE_DB_POOLER_URL: '',
};
const serverEnv = {
  ...process.env, ...supabaseEnv, ...secrets, NODE_ENV: 'development', APP_ENV: 'development', NEXT_PUBLIC_APP_URL: appOrigin,
  PAYMENT_PROVIDER: 'DEMO', PAYMENT_PROVIDER_ALLOWLIST: 'DEMO', PAYMENT_LIVE_ENABLED: 'false',
  ...emailEnvironment(),
  MARKETING_PUBLISH_MODE: 'sandbox', MARKETING_LIVE_PUBLISHING_ENABLED: 'false', DELIVERY_PROOF_SCANNER_MODE: 'SANDBOX', NEXT_TELEMETRY_DISABLED: '1',
};
const server = spawn(process.execPath, [resolve(root, 'apps/web/node_modules/next/dist/bin/next'), 'dev', '--port', String(port), '--hostname', 'localhost'], { cwd: resolve(root, 'apps/web'), env: serverEnv, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
// FULL_CYCLE_SERVER_LOG=<file> keeps the server output, to tell a slow compilation from a slow page.
if (process.env.FULL_CYCLE_SERVER_LOG) {
  const log = createWriteStream(process.env.FULL_CYCLE_SERVER_LOG);
  server.stdout.pipe(log, { end: false }); server.stderr.pipe(log, { end: false });
} else { server.stdout.resume(); server.stderr.resume(); }
let exited = false; server.once('exit', () => { exited = true; });

async function stopServer() {
  if (exited) return;
  if (process.platform === 'win32') { try { await execute('taskkill.exe', ['/PID', String(server.pid), '/T', '/F'], { windowsHide: true }); } catch { /* already gone */ } }
  else server.kill('SIGTERM');
  for (let i = 0; i < 50 && !exited; i += 1) await delay(200);
}

let code = 1;
try {
  const end = Date.now() + 180_000;
  let ready = false;
  while (Date.now() < end && !ready) {
    assert.equal(exited, false, 'FULL_CYCLE_SERVER_EXITED');
    try { const response = await fetch(`${baseUrl}/fr`, { redirect: 'manual', signal: AbortSignal.timeout(5_000) }); await response.arrayBuffer(); ready = response.status < 500; } catch { /* starting */ }
    if (!ready) await delay(500);
  }
  assert.ok(ready, 'FULL_CYCLE_SERVER_NOT_READY');
  console.log(realEmail ? `FULL_CYCLE_EMAIL REAL (Resend) -> ${inviteeMailbox} sub-addresses only; network invitation links: ${appOrigin === baseUrl ? 'none (no https origin)' : appOrigin}` : `FULL_CYCLE_EMAIL DEMO (nothing is sent); invitation link origin ${appOrigin}`);
  const locales = (process.env.FULL_CYCLE_LOCALES ?? 'fr').split(',').filter((value) => ['fr', 'ar'].includes(value));
  const child = spawn(process.execPath, [resolve(root, 'node_modules/@playwright/test/cli.js'), 'test', spec, ...(spec === specs[0] ? ['--project=chromium-desktop'] : []), '--workers=1', '--retries=0', '--reporter=line', ...(process.env.FULL_CYCLE_HEADED === '1' ? ['--headed'] : [])], {
    cwd: root, stdio: 'inherit', windowsHide: true,
    env: { ...process.env, E2E_BASE_URL: baseUrl, E2E_EXTERNAL_SERVER: '1', E2E_LOCAL_ISOLATED: '1', FULL_CYCLE_LOCALES: locales.join(','),
      FULL_CYCLE_SUPABASE_URL: local.supabaseUrl, FULL_CYCLE_PUBLISHABLE_KEY: local.publishableKey, FULL_CYCLE_SERVICE_ROLE_KEY: local.serviceRoleKey,
      FULL_CYCLE_DATABASE_URL: local.databaseUrl, FULL_CYCLE_APP_ENCRYPTION_KEY: secrets.APP_ENCRYPTION_KEY, FULL_CYCLE_CRON_SECRET: secrets.CRON_SECRET, FULL_CYCLE_INTERNAL_WEBHOOK_SECRET: secrets.INTERNAL_WEBHOOK_SECRET,
      FULL_CYCLE_RUN_ID: runId, FULL_CYCLE_INVITEE_EMAIL: inviteeMailbox, FULL_CYCLE_REAL_EMAIL: realEmail ? '1' : '0', FULL_CYCLE_PUBLIC_ORIGIN: appOrigin === baseUrl ? '' : appOrigin,
      RESEND_API_KEY: '', PLAYWRIGHT_VIDEO: 'off',
      // Headed runs pause 5 s after each step and slow actions down, unless explicitly overridden.
      FULL_CYCLE_STEP_PAUSE_MS: process.env.FULL_CYCLE_STEP_PAUSE_MS ?? (process.env.FULL_CYCLE_HEADED === '1' ? '5000' : '0'),
      FULL_CYCLE_SLOW_MO_MS: process.env.FULL_CYCLE_SLOW_MO_MS ?? (process.env.FULL_CYCLE_HEADED === '1' ? '250' : '0') },
  });
  code = await new Promise((done) => { child.once('exit', (value) => done(value ?? 1)); child.once('error', () => done(1)); });
} finally {
  await stopServer();
}
process.exitCode = code;
