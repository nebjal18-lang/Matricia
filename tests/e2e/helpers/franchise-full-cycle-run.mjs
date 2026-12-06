// Local-only runner for tests/e2e/franchise-full-cycle.spec.ts.
// Own Next dev server on port 5190 (5173 stays reserved for the final audit),
// local Docker Supabase only, DEMO payment/e-mail modes, ephemeral secrets.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { connect } from 'node:net';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import { parseEnv } from '../../../scripts/p05-e2e/environment.mjs';

const root = resolve(import.meta.dirname, '../../..');
const port = 5190;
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
const secrets = { APP_ENCRYPTION_KEY: randomBytes(32).toString('hex'), CRON_SECRET: randomBytes(32).toString('base64url') };
const supabaseEnv = {
  NEXT_PUBLIC_SUPABASE_URL: local.supabaseUrl, SUPABASE_URL: local.supabaseUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.publishableKey, NEXT_PUBLIC_SUPABASE_ANON_KEY: local.publishableKey, SUPABASE_ANON_KEY: local.publishableKey,
  SUPABASE_SERVICE_ROLE_KEY: local.serviceRoleKey, DIRECT_URL: local.databaseUrl, DATABASE_URL: local.databaseUrl, SUPABASE_DB_POOLER_URL: '',
};
const serverEnv = {
  ...process.env, ...supabaseEnv, ...secrets, NODE_ENV: 'development', APP_ENV: 'development', NEXT_PUBLIC_APP_URL: baseUrl,
  PAYMENT_PROVIDER: 'DEMO', PAYMENT_PROVIDER_ALLOWLIST: 'DEMO', PAYMENT_LIVE_ENABLED: 'false',
  EMAIL_DELIVERY_MODE: 'DEMO', EMAIL_LIVE_DELIVERY_ENABLED: 'false', RESEND_API_KEY: '', EMAIL_PROVIDER_TOKEN: '',
  MARKETING_PUBLISH_MODE: 'sandbox', MARKETING_LIVE_PUBLISHING_ENABLED: 'false', DELIVERY_PROOF_SCANNER_MODE: 'SANDBOX', NEXT_TELEMETRY_DISABLED: '1',
};
const server = spawn(process.execPath, [resolve(root, 'apps/web/node_modules/next/dist/bin/next'), 'dev', '--port', String(port), '--hostname', 'localhost'], { cwd: resolve(root, 'apps/web'), env: serverEnv, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
server.stdout.resume(); server.stderr.resume();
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
  const locales = (process.env.FULL_CYCLE_LOCALES ?? 'fr').split(',').filter((value) => ['fr', 'ar'].includes(value));
  const child = spawn(process.execPath, [resolve(root, 'node_modules/@playwright/test/cli.js'), 'test', 'tests/e2e/franchise-full-cycle.spec.ts', '--project=chromium-desktop', '--workers=1', '--retries=0', '--reporter=line'], {
    cwd: root, stdio: 'inherit', windowsHide: true,
    env: { ...process.env, E2E_BASE_URL: baseUrl, E2E_EXTERNAL_SERVER: '1', E2E_LOCAL_ISOLATED: '1', FULL_CYCLE_LOCALES: locales.join(','),
      FULL_CYCLE_SUPABASE_URL: local.supabaseUrl, FULL_CYCLE_PUBLISHABLE_KEY: local.publishableKey, FULL_CYCLE_SERVICE_ROLE_KEY: local.serviceRoleKey,
      FULL_CYCLE_DATABASE_URL: local.databaseUrl, FULL_CYCLE_APP_ENCRYPTION_KEY: secrets.APP_ENCRYPTION_KEY, FULL_CYCLE_CRON_SECRET: secrets.CRON_SECRET, PLAYWRIGHT_VIDEO: 'off' },
  });
  code = await new Promise((done) => { child.once('exit', (value) => done(value ?? 1)); child.once('error', () => done(1)); });
} finally {
  await stopServer();
}
process.exitCode = code;
