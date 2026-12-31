"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { moneyToMinor, uuidSchema } from "@/modules/shared/lib/disputes/model";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

export type ReplacementState = { status: "idle" } | { status: "success"; outcome: "CLIENT" | "APPROVED" | "ACTIVATED" } | { status: "error"; reason: string };

const base = z.object({ locale: z.enum(["fr", "ar"]), caseId: uuidSchema, reassignmentId: uuidSchema, rowVersion: z.coerce.number().int().positive(), idempotencyKey: uuidSchema });

function failure(code: string | undefined): ReplacementState {
  return { status: "error", reason: code === "42501" ? "FORBIDDEN" : code === "PT409" || code === "22023" ? "CONFLICT" : "UNAVAILABLE" };
}
function refresh(locale: string, caseId: string) {
  revalidatePath(`/${locale}/administration/litiges/${caseId}`);
  revalidatePath(`/${locale}/client/litiges/${caseId}`);
}

/** Proposes the replacement. A quote brings its own price: the typed amount only counts for the framework rate. */
export async function proposeReplacement(_: ReplacementState, form: FormData): Promise<ReplacementState> {
  const parsed = base.extend({ providerId: uuidSchema, price: z.union([z.literal("FRAMEWORK_RATE"), uuidSchema]), cost: z.string().optional() }).safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const { price, providerId, caseId, locale } = parsed.data;
  const client = await getSupabaseServerClient();
  let cost: string | null;
  if (price === "FRAMEWORK_RATE") cost = moneyToMinor(parsed.data.cost ?? "");
  else {
    const quote = await client.from("quote_versions").select("total_minor").eq("id", price).eq("provider_organization_id", providerId).maybeSingle();
    if (quote.error) return failure(quote.error.code);
    cost = quote.data ? String(quote.data.total_minor) : null;
  }
  if (cost === null) return { status: "error", reason: "VALIDATION" };
  const result = await client.rpc("propose_mission_reassignment", { p_reassignment_id: parsed.data.reassignmentId, p_provider_organization_id: providerId, p_pricing_mode: price === "FRAMEWORK_RATE" ? "FRAMEWORK_RATE" : "NEW_QUOTE", p_quote_version_id: price === "FRAMEWORK_RATE" ? null : price, p_proposed_cost_minor: cost, p_expected_row_version: parsed.data.rowVersion, p_idempotency_key: parsed.data.idempotencyKey, p_correlation_id: randomUUID() });
  if (result.error) return failure(result.error.code);
  refresh(locale, caseId);
  const outcome = z.object({ outcome: z.string() }).safeParse(result.data);
  return { status: "success", outcome: outcome.success && outcome.data.outcome === "CLIENT_APPROVAL_REQUIRED" ? "CLIENT" : "APPROVED" };
}

export async function activateReplacement(_: ReplacementState, form: FormData): Promise<ReplacementState> {
  const parsed = base.extend({ missionId: uuidSchema }).safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const client = await getSupabaseServerClient();
  const mission = await client.from("missions").select("contract_id").eq("id", parsed.data.missionId).maybeSingle();
  if (mission.error) return failure(mission.error.code);
  if (!mission.data) return { status: "error", reason: "VALIDATION" };
  const result = await client.rpc("activate_mission_reassignment", { p_reassignment_id: parsed.data.reassignmentId, p_replacement_contract_id: mission.data.contract_id, p_replacement_mission_id: parsed.data.missionId, p_expected_row_version: parsed.data.rowVersion, p_idempotency_key: parsed.data.idempotencyKey, p_correlation_id: randomUUID() });
  if (result.error) return failure(result.error.code);
  refresh(parsed.data.locale, parsed.data.caseId);
  return { status: "success", outcome: "ACTIVATED" };
}
