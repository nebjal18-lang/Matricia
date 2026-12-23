import "server-only";
import { z } from "zod";
import type { PrediagnosticRules } from "@matricia/prediagnostic-engine";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnvironment } from "@/modules/shared/lib/env";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const envelopeSchema = z.object({
  version: z.number().int().positive(),
  content_hash: z.string().regex(/^[0-9a-f]{64}$/u),
  rules: z.object({
    schema: z.literal("matricia.prediagnostic.rules"),
    version: z.number().int().positive(),
    sectors: z.array(z.object({ code: z.string(), fr: z.string(), ar: z.string() })).min(1),
    sizes: z.array(z.object({ code: z.string(), fr: z.string(), ar: z.string() })).min(1),
    domains: z.array(z.object({ id: z.string() }).passthrough()).length(7),
  }).passthrough(),
});

export type PublishedPrediagnosticRules = { version: number; contentHash: string; rules: PrediagnosticRules };

/** The effective version rarely changes; a short cache spares one large read per answer. */
const cacheMs = 60_000;
const cache = new Map<string, { loadedAt: number; value: PublishedPrediagnosticRules }>();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/**
 * Reads the latest approved, effective rules through `get_prediagnostic_rules_v1` (structure checked by the
 * database when the version was published). With a franchise, the franchise's approved questions are added by the
 * database (`get_prediagnostic_rules_for_franchise_v1`). Returns null when no version can be served.
 */
export async function loadPublishedPrediagnosticRules(franchiseId: string | null = null, now = Date.now()): Promise<PublishedPrediagnosticRules | null> {
  const scope = franchiseId && uuidPattern.test(franchiseId) ? franchiseId.toLowerCase() : "common";
  // The common rules rarely change and are cached; the questions of a franchise are read each time, so that an approval or a
  // retirement reaches its clients at once.
  const hit = scope === "common" ? cache.get(scope) : undefined;
  if (hit && now - hit.loadedAt < cacheMs) return hit.value;
  // Public content read with the publishable key and no session: reading it never touches the visitor's cookies.
  const environment = getPublicEnvironment();
  const client = createClient(environment.NEXT_PUBLIC_SUPABASE_URL, environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
  const result = scope === "common" ? await client.rpc("get_prediagnostic_rules_v1") : await client.rpc("get_prediagnostic_rules_for_franchise_v1", { p_franchise_id: scope });
  if (result.error || result.data === null) return null;
  const parsed = envelopeSchema.safeParse(result.data);
  if (!parsed.success || parsed.data.rules.version !== parsed.data.version) return null;
  const value: PublishedPrediagnosticRules = {
    version: parsed.data.version,
    contentHash: parsed.data.content_hash,
    rules: parsed.data.rules as unknown as PrediagnosticRules,
  };
  if (scope === "common") cache.set(scope, { loadedAt: now, value });
  return value;
}

/** Test hook: forget the cached version. */
export function resetPublishedPrediagnosticRulesCache(): void {
  cache.clear();
}

/**
 * Franchise that brought the signed-in client into the network (one organization when given), or null: visitors and
 * clients without a franchise get the common rules only.
 */
export async function loadPrediagnosticFranchiseId(organizationId: string | null = null): Promise<string | null> {
  const client = await getSupabaseServerClient();
  const { data } = await client.auth.getUser();
  if (!data.user) return null;
  const result = await client.rpc("my_prediagnostic_franchise_v1", organizationId ? { p_organization_id: organizationId } : {});
  return typeof result.data === "string" && uuidPattern.test(result.data) ? result.data : null;
}
