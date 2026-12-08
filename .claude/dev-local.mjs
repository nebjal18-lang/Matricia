// Local dev server bound to the Docker Supabase only. Never reads or prints .env.local.
// Process environment overrides .env files, so the production project cannot be reached.
import { execFileSync, spawn } from 'node:child_process';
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

const env = {
  ...process.env,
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
for (const [key, value] of Object.entries(env)) {
  if (typeof value === 'string' && /supabase\.co|pooler\.supabase\.com/i.test(value) && /SUPABASE|DATABASE|DIRECT_URL|POOLER/.test(key)) throw new Error(`DEV_LOCAL_REMOTE_VALUE_REMAINS:${key}`);
}
console.log('dev-local: Supabase', supabaseUrl);
const child = spawn('npm', ['--prefix', 'apps/web', 'run', 'dev'], { cwd: root, env, stdio: 'inherit', shell: true, windowsHide: true });
child.on('exit', (code) => process.exit(code ?? 1));
