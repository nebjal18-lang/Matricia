// `pnpm dev:local`: run the app against the local Docker Supabase, without editing .env.local.
// Keys are read from `supabase status` and passed to the dev server only; they are never printed.
import { spawnSync } from "node:child_process";
import { seedLocalDemoAccounts } from "./seed-local-demo.mjs";

const run = (command, options = {}) => spawnSync(command, { shell: true, stdio: "inherit", ...options });

const status = run("pnpm exec supabase status -o env", { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
const values = Object.fromEntries(
  [...(status.stdout ?? "").matchAll(/^([A-Z_]+)="?([^"\r\n]*)"?\s*$/gm)].map((match) => [match[1], match[2]]),
);
const url = values.API_URL;
const publishableKey = values.PUBLISHABLE_KEY || values.ANON_KEY;
const serviceRoleKey = values.SERVICE_ROLE_KEY || values.SECRET_KEY;

if (status.status !== 0 || !url || !publishableKey || !serviceRoleKey) {
  console.error("Base locale introuvable. Ouvrez Docker Desktop, lancez « pnpm exec supabase start », puis recommencez.");
  process.exit(1);
}
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname)) {
  console.error("Arrêt : la base annoncée n'est pas locale.");
  process.exit(1);
}

// --include-all: merged branches bring migrations dated before ones already applied here.
if (run("pnpm exec supabase migration up --include-all").status !== 0) {
  console.error("Arrêt : les migrations locales n'ont pas pu être appliquées (voir l'erreur ci-dessus).");
  process.exit(1);
}

try {
  await seedLocalDemoAccounts({ url, serviceRoleKey, databaseUrl: values.DB_URL });
} catch (error) {
  console.error(`Comptes démo non préparés : ${error.message}. L'application démarre quand même.`);
}

console.log(`Base locale utilisée : ${url}`);
const dev = run("pnpm dev", {
  env: {
    ...process.env,
    APP_ENV: "development",
    VERCEL_ENV: "development",
    // Both override .env.local, which may describe the hosted site.
    NEXT_PUBLIC_APP_URL: "http://localhost:5173",
    AUTH_EMAIL_OTP_LENGTH: "6",
    MATRICIA_DEMO_ACCESS_ENABLED: "true",
    NEXT_PUBLIC_SUPABASE_URL: url,
    SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
  },
});
process.exit(dev.status ?? 1);
