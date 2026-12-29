import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

/** ICE typed in a profile form when the organization was created without one. */
export const missingIceSchema = z
  .union([z.null(), z.string()])
  .transform((value) => (value ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .pipe(z.string().min(8).max(32));

/** null: no ICE field in the form; "invalid": empty or malformed; otherwise the normalized ICE. */
export function readMissingIce(form: FormData): string | "invalid" | null {
  if (!form.has("ice")) return null;
  const parsed = missingIceSchema.safeParse(form.get("ice"));
  return parsed.success ? parsed.data : "invalid";
}

/** Records the ICE before the profile is saved; the database refuses an ICE held by another organization. */
export async function registerMissingIce(
  client: Awaited<ReturnType<typeof getSupabaseServerClient>>,
  organizationId: string,
  ice: string,
): Promise<"ok" | "ICE_TAKEN" | "UNAVAILABLE"> {
  const { error } = await client.rpc("register_organization_ice_v1", { p_organization_id: organizationId, p_ice: ice, p_correlation_id: randomUUID() });
  if (!error) return "ok";
  return error.message.includes("ORGANIZATION_ICE_ALREADY_EXISTS") ? "ICE_TAKEN" : "UNAVAILABLE";
}
