"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { evaluatePrediagnosticStep, type PrediagnosticStepResponse } from "@/modules/public/data/prediagnostic/evaluate";
import { loadPrediagnosticFranchiseId, loadPublishedPrediagnosticRules } from "@/modules/public/data/prediagnostic/rules-repository";
import { buildPrediagnosticSavePayload, prediagnosticIdempotencyKey } from "@/modules/public/data/prediagnostic/save-payload";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { recordMarketingFunnelEvent } from "@/modules/shared/lib/marketing-autopilot/funnel";

/** One step of the public prediagnostic: the published rules decide the next question or the result. */
export async function evaluatePublicPrediagnostic(input: unknown): Promise<PrediagnosticStepResponse> {
  const published = await loadPublishedPrediagnosticRules(await loadPrediagnosticFranchiseId());
  return evaluatePrediagnosticStep(published?.rules ?? null, input);
}

export type SavePrediagnosticResponse =
  | { status: "success"; intakeId: string }
  | { status: "error"; reason: "VALIDATION" | "FORBIDDEN" | "UNAVAILABLE" | "RULES_CHANGED" };

const saveSchema = z.object({ organizationId: z.string().uuid(), state: z.unknown() }).strict();

/**
 * Saves a finished prediagnostic in one of the signed-in client's organizations. The result is recomputed
 * here from the answers and the published rules; the database checks it against that rules version.
 */
export async function savePublicPrediagnostic(input: unknown): Promise<SavePrediagnosticResponse> {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const published = await loadPublishedPrediagnosticRules(await loadPrediagnosticFranchiseId(parsed.data.organizationId));
  const built = buildPrediagnosticSavePayload(published?.rules ?? null, parsed.data.state);
  if (!built.ok) {
    return { status: "error", reason: built.code === "RULES_CHANGED" ? "RULES_CHANGED" : built.code === "RULES_UNAVAILABLE" ? "UNAVAILABLE" : "VALIDATION" };
  }
  const { payload } = built;
  const client = await getSupabaseServerClient();
  const result = await client.rpc("save_prediagnostic_intake_v3", {
    p_organization_id: parsed.data.organizationId,
    p_rules_version: payload.rulesVersion,
    p_state: payload.state,
    p_needs: payload.needs,
    p_result: payload.result,
    p_locale: payload.locale,
    p_idempotency_key: prediagnosticIdempotencyKey(parsed.data.organizationId, payload),
    p_correlation_id: randomUUID(),
  });
  if (result.error) return { status: "error", reason: result.error.code === "42501" ? "FORBIDDEN" : result.error.code === "22023" ? "VALIDATION" : "UNAVAILABLE" };
  const response = z.object({ outcome: z.literal("PUBLIC_DIAGNOSTIC_INTAKE_SAVED"), intake_id: z.string().uuid(), replayed: z.boolean() }).passthrough().safeParse(result.data);
  if (!response.success) return { status: "error", reason: "UNAVAILABLE" };
  if (!response.data.replayed) await recordMarketingFunnelEvent("DIAGNOSTIC_STARTED", response.data.intake_id);
  revalidatePath(`/${payload.locale}/client/diagnostics`);
  return { status: "success", intakeId: response.data.intake_id };
}
