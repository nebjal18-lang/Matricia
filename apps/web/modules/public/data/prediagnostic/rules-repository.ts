import "server-only";
import { z } from "zod";
import type { PrediagnosticRules } from "@matricia/prediagnostic-engine";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnvironment } from "@/modules/shared/lib/env";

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
let cached: { loadedAt: number; value: PublishedPrediagnosticRules } | null = null;

/**
 * Reads the latest approved, effective rules through `get_prediagnostic_rules_v1` (structure checked by the
 * database when the version was published). Returns null when no version can be served.
 */
export async function loadPublishedPrediagnosticRules(now = Date.now()): Promise<PublishedPrediagnosticRules | null> {
  if (cached && now - cached.loadedAt < cacheMs) return cached.value;
  // Public content read with the publishable key and no session: reading it never touches the visitor's cookies.
  const environment = getPublicEnvironment();
  const client = createClient(environment.NEXT_PUBLIC_SUPABASE_URL, environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
  const result = await client.rpc("get_prediagnostic_rules_v1");
  if (result.error || result.data === null) return null;
  const parsed = envelopeSchema.safeParse(result.data);
  if (!parsed.success || parsed.data.rules.version !== parsed.data.version) return null;
  const value: PublishedPrediagnosticRules = {
    version: parsed.data.version,
    contentHash: parsed.data.content_hash,
    rules: parsed.data.rules as unknown as PrediagnosticRules,
  };
  cached = { loadedAt: now, value };
  return value;
}

/** Test hook: forget the cached version. */
export function resetPublishedPrediagnosticRulesCache(): void {
  cached = null;
}
