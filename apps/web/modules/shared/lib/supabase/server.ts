import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicEnvironment } from "@/modules/shared/lib/env";
import { withRequestCache } from "./request-cache";
import { shareUserLookup } from "./share-user-lookup";
import { createTimeoutFetch } from "./timeout-fetch";

/** React keeps one value per page being rendered, and none inside an action or a route. */
const renderScope = withRequestCache(() => ({}));

async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  const environment = getPublicEnvironment();
  const client = createServerClient(environment.NEXT_PUBLIC_SUPABASE_URL, environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    global: { fetch: createTimeoutFetch() },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const cookie of cookiesToSet) cookieStore.set(cookie.name, cookie.value, cookie.options);
        } catch {
          // Server Components cannot always persist refreshed cookies; proxy.ts owns refresh persistence.
        }
      },
    },
  });
  if (renderScope() === renderScope()) shareUserLookup(client.auth);
  return client;
}

export const getSupabaseServerClient = withRequestCache(createSupabaseServerClient);

/** One Auth round-trip per request for all Server Components / loaders. */
export const getServerAuthUser = withRequestCache(async () => {
  const client = await getSupabaseServerClient();
  return client.auth.getUser();
});
