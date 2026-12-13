// Local dev server bound to the Docker Supabase only.
// Next loads the root .env files (apps/web/next.config.ts) but never overrides a key already
// present in process.env, even an empty one. This launcher therefore lists the key NAMES of
// those files (values are never read into a variable, logged or printed) and passes every one
// of them as '' unless it is set explicitly below. Production URLs, tokens, payment, email,
// AI and encryption secrets cannot reach the dev process.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const raw = execFileSync(process.execPath, [resolve(root, 'node_modules/supabase/dist/supabase.js'), 'status', '-o', 'env'], { cwd: root, windowsHide: true, encoding: 'utf8', timeout: 60_000 });
const status = Object.fromEntries(raw.split(/\r?\n/).map((line) => line.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]));

function local(value, protocol, port) {
  const url = new URL(value);
  if (url.protocol !== protocol || !['127.0.0.1', 'localhost'].includes(url.hostname) || url.port !== port) throw new Error('DEV_LOCAL_SUPABASE_NOT_LOCAL');
  return url;
}

const supabaseUrl = local(status.API_URL, 'http:', '54321').origin;
const databaseUrl = local(status.DB_URL, 'postgresql:', '54322').toString();
const publishableKey = status.PUBLISHABLE_KEY || status.ANON_KEY;
const serviceRoleKey = status.SERVICE_ROLE_KEY;
if (!publishableKey || !serviceRoleKey) throw new Error('DEV_LOCAL_KEYS_MISSING');

const explicit = {
  APP_ENV: 'development',
  MATRICIA_DEMO_ACCESS_ENABLED: 'true',
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
  SUPABASE_URL: supabaseUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: publishableKey,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: publishableKey,
  SUPABASE_ANON_KEY: publishableKey,
  SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
  DIRECT_URL: databaseUrl,
  DATABASE_URL: databaseUrl,
  SUPABASE_DB_POOLER_URL: '',
  NEXT_PUBLIC_APP_URL: 'http://localhost:5173',
  PAYMENT_PROVIDER: 'DEMO',
  PAYMENT_PROVIDER_ALLOWLIST: 'DEMO',
  PAYMENT_LIVE_ENABLED: 'false',
  EMAIL_DELIVERY_MODE: 'DEMO',
  EMAIL_LIVE_DELIVERY_ENABLED: 'false',
  MARKETING_PUBLISH_MODE: 'sandbox',
  MARKETING_LIVE_PUBLISHING_ENABLED: 'false',
};

// Same files and order as @next/env in development; only key names are kept.
const envFiles = ['.env.development.local', '.env.local', '.env.development', '.env'].map((name) => resolve(root, name));
const fileKeys = new Set();
for (const file of envFiles) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const key = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/)?.[1];
    if (key) fileKeys.add(key);
  }
}

const env = { ...process.env };
for (const key of fileKeys) env[key] = '';
// A parent shell may also export live values: blank the sensitive families it could carry.
for (const key of Object.keys(env)) {
  if (/^(SUPABASE_|NEXT_PUBLIC_SUPABASE_|DATABASE_URL|DIRECT_URL|POSTGRES|PG(HOST|PASSWORD|USER|DATABASE)|PAYPAL_|CMI_|RESEND_|OPENAI_|ANTHROPIC_|CRON_SECRET|INTERNAL_WEBHOOK_SECRET|APP_ENCRYPTION_KEY|EMAIL_PROVIDER|MARKETING_)/.test(key)) env[key] = '';
}
Object.assign(env, explicit);

for (const [key, value] of Object.entries(env)) {
  if (typeof value === 'string' && /supabase\.co|pooler\.supabase\.com/i.test(value)) throw new Error(`DEV_LOCAL_REMOTE_VALUE_REMAINS:${key}`);
}

console.log('dev-local: Supabase', supabaseUrl, '| env file keys neutralized:', fileKeys.size);
const child = spawn('npm', ['--prefix', 'apps/web', 'run', 'dev', '--', '--hostname', 'localhost'], { cwd: root, env, stdio: 'inherit', shell: true, windowsHide: true });

function stop(signal) {
  if (child.exitCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  else child.kill(signal);
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop(signal));
process.on('exit', () => stop('SIGTERM'));
child.on('exit', (code) => process.exit(code ?? 1));
