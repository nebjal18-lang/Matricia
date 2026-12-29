type DemoAccessEnvironment = {
  APP_ENV?: string;
  VERCEL_ENV?: string;
  MATRICIA_DEMO_ACCESS_ENABLED?: string;
  MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED?: string;
  [key: string]: string | undefined;
};

const nonProductionEnvironments = new Set(["development", "staging", "test"]);
const localHosts = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** Same precedence as the app's Supabase clients: the database the shortcuts would write to. */
function usesLocalDatabase(env: DemoAccessEnvironment): boolean {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim() || env.SUPABASE_URL?.trim();
  return Boolean(url && URL.canParse(url) && localHosts.has(new URL(url).hostname));
}

/**
 * Public one-click demo access, including admin, requires explicit opt-in,
 * except on the local development server (`next dev`, NODE_ENV=development)
 * connected to a local Supabase, outside production, where it is on unless
 * MATRICIA_DEMO_ACCESS_ENABLED=false.
 */
export function isDemoAccessEnabled(env: DemoAccessEnvironment = process.env): boolean {
  const production = env.APP_ENV === "production" || env.VERCEL_ENV === "production";
  if (env.NODE_ENV === "development" && !production && (!env.VERCEL_ENV || env.VERCEL_ENV === "development") && env.MATRICIA_DEMO_ACCESS_ENABLED !== "false" && usesLocalDatabase(env)) return true;
  if (env.MATRICIA_DEMO_ACCESS_ENABLED !== "true") return false;
  if (env.APP_ENV === "production" || env.VERCEL_ENV === "production") {
    return env.MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED === "true";
  }
  return Boolean(env.APP_ENV && nonProductionEnvironments.has(env.APP_ENV));
}
