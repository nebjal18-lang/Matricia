import "server-only";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

export const singleAdminBootstrapSchema = z.object({
  governor_count: z.number().int().min(0),
  eligible: z.boolean(),
  active: z.boolean(),
  bootstrap: z.object({ id: z.string().uuid(), enabled_at: z.string(), expires_at: z.string(), reason: z.string(), mine: z.boolean() }).nullable(),
});
export type SingleAdminBootstrap = z.infer<typeof singleAdminBootstrapSchema>;
export type SingleAdminBootstrapFailure = "FORBIDDEN" | "VALIDATION" | "SECOND_ADMIN" | "ALREADY_ACTIVE" | "CAP_REACHED" | "NOT_ACTIVE" | "STALE" | "UNAVAILABLE";

export function singleAdminBootstrapFailure(error: { code?: string; message?: string } | null | undefined): SingleAdminBootstrapFailure {
  const message = error?.message ?? "";
  if (message.includes("SINGLE_ADMIN_BOOTSTRAP_SECOND_ADMIN_EXISTS")) return "SECOND_ADMIN";
  if (message.includes("SINGLE_ADMIN_BOOTSTRAP_ALREADY_ACTIVE")) return "ALREADY_ACTIVE";
  if (message.includes("SINGLE_ADMIN_BOOTSTRAP_CAP_REACHED")) return "CAP_REACHED";
  if (message.includes("SINGLE_ADMIN_BOOTSTRAP_NOT_ACTIVE")) return "NOT_ACTIVE";
  if (message.includes("SINGLE_ADMIN_BOOTSTRAP_INVALID") || error?.code === "22023") return "VALIDATION";
  if (error?.code === "42501") return "FORBIDDEN";
  if (error?.code === "PT409" || error?.code === "40001") return "STALE";
  return "UNAVAILABLE";
}

/** Status of the time-boxed single-administrator mode; null when the actor is not a platform governor. */
export async function loadSingleAdminBootstrap(): Promise<SingleAdminBootstrap | null> {
  const client = await getSupabaseServerClient();
  const result = await client.rpc("get_single_admin_bootstrap_v1");
  if (result.error) return null;
  const parsed = singleAdminBootstrapSchema.safeParse(result.data);
  return parsed.success ? parsed.data : null;
}

type Outcome = { status: "success" } | { status: "error"; reason: SingleAdminBootstrapFailure };

export async function enableSingleAdminBootstrap(input: { days: number; reason: string; idempotencyKey: string }): Promise<Outcome> {
  const client = await getSupabaseServerClient();
  const result = await client.rpc("enable_single_admin_bootstrap_v1", { p_days: input.days, p_reason: input.reason, p_idempotency_key: input.idempotencyKey });
  if (result.error) return { status: "error", reason: singleAdminBootstrapFailure(result.error) };
  return z.object({ outcome: z.literal("SINGLE_ADMIN_BOOTSTRAP_ENABLED") }).passthrough().safeParse(result.data).success ? { status: "success" } : { status: "error", reason: "UNAVAILABLE" };
}

export async function revokeSingleAdminBootstrap(input: { reason: string; idempotencyKey: string }): Promise<Outcome> {
  const client = await getSupabaseServerClient();
  const result = await client.rpc("revoke_single_admin_bootstrap_v1", { p_reason: input.reason, p_idempotency_key: input.idempotencyKey });
  if (result.error) return { status: "error", reason: singleAdminBootstrapFailure(result.error) };
  return z.object({ outcome: z.literal("SINGLE_ADMIN_BOOTSTRAP_REVOKED") }).passthrough().safeParse(result.data).success ? { status: "success" } : { status: "error", reason: "UNAVAILABLE" };
}
