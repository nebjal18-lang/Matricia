"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hasPlatformRole, loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import { vatDecisionInput, vatStatusRefusal, type VatStatusActionState } from "@/modules/shared/lib/provider-vat/model";

const decided = z.object({ outcome: z.enum(["PROVIDER_VAT_STATUS_VALIDATED", "PROVIDER_VAT_STATUS_REJECTED"]) });

export async function decideProviderVatStatus(_: VatStatusActionState, form: FormData): Promise<VatStatusActionState> {
  const access = await loadMyPlatformAccess();
  if (access.status !== "ok" || !access.requirementSatisfied || !hasPlatformRole(access.roles, ["SUPER_ADMIN", "MATRICIA_ADMIN", "FINANCE_MANAGER"])) {
    return { status: "error", reason: "VAT_STATUS_FINANCE_AAL2_REQUIRED" };
  }
  const input = vatDecisionInput.safeParse(Object.fromEntries(form));
  if (!input.success) return { status: "error", reason: "VAT_STATUS_DECISION_INVALID" };
  const value = input.data;
  const result = await access.client.rpc("decide_provider_vat_status_v1", {
    p_declaration_id: value.declarationId,
    p_decision: value.decision,
    p_valid_until: value.decision === "VALIDATED" && value.validUntil ? value.validUntil : null,
    p_validation_reference: value.reference,
    p_reason: value.reason,
    p_expected_content_hash: value.contentHash,
    p_idempotency_key: value.key,
    p_correlation_id: randomUUID(),
  });
  if (result.error) return vatStatusRefusal(result.error);
  if (!decided.safeParse(result.data).success) return { status: "error", reason: "FAILED" };
  revalidatePath(`/${value.locale}/administration/statuts-tva`);
  return { status: "success" };
}
