"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hasPlatformRole, loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import {
  dirhamsToMinor,
  vatDecisionInput,
  vatEndingInput,
  vatRuleProposalInput,
  vatStatusRefusal,
  type VatStatusActionState,
} from "@/modules/shared/lib/provider-vat/model";

const decided = z.object({ outcome: z.enum(["PROVIDER_VAT_STATUS_VALIDATED", "PROVIDER_VAT_STATUS_REJECTED"]) });

const financeRoles = ["SUPER_ADMIN", "MATRICIA_ADMIN", "FINANCE_MANAGER"] as const;
const ended = z.object({ outcome: z.literal("PROVIDER_VAT_EXEMPTION_ENDED") });
const proposed = z.object({ outcome: z.string().min(3) });

async function financeClient() {
  const access = await loadMyPlatformAccess();
  return access.status === "ok" && access.requirementSatisfied && hasPlatformRole(access.roles, [...financeRoles]) ? access.client : null;
}

export async function endProviderVatExemption(_: VatStatusActionState, form: FormData): Promise<VatStatusActionState> {
  const client = await financeClient();
  if (!client) return { status: "error", reason: "VAT_STATUS_FINANCE_AAL2_REQUIRED" };
  const input = vatEndingInput.safeParse(Object.fromEntries(form));
  if (!input.success) return { status: "error", reason: "VAT_STATUS_END_INVALID" };
  const value = input.data;
  const result = await client.rpc("end_provider_vat_exemption_v1", {
    p_declaration_id: value.declarationId,
    p_ends_on: value.endsOn,
    p_validation_reference: value.reference,
    p_reason: value.reason,
    p_expected_content_hash: value.contentHash,
    p_idempotency_key: value.key,
    p_correlation_id: randomUUID(),
  });
  if (result.error) return vatStatusRefusal(result.error);
  if (!ended.safeParse(result.data).success) return { status: "error", reason: "FAILED" };
  revalidatePath(`/${value.locale}/administration/statuts-tva`);
  return { status: "success" };
}

/** A new ceiling or duration is a new draft version of the tax rule, approved in the tax screen. */
export async function proposeVatExemptionRule(_: VatStatusActionState, form: FormData): Promise<VatStatusActionState> {
  const client = await financeClient();
  if (!client) return { status: "error", reason: "MOROCCO_TAX_PROPOSAL_DENIED" };
  const input = vatRuleProposalInput.safeParse(Object.fromEntries(form));
  if (!input.success) return { status: "error", reason: "INVALID_MOROCCO_TAX_RULE" };
  const value = input.data;
  const ceiling = dirhamsToMinor(value.ceiling);
  if (ceiling === null || ceiling === "0") return { status: "error", reason: "INVALID_MOROCCO_TAX_RULE" };
  const result = await client.rpc("propose_morocco_tax_rule", {
    p_audit_organization_id: null,
    p_category_code: "PROVIDER_SMALL_BUSINESS_EXEMPTION",
    p_rule_type: "EXEMPT",
    p_rate_basis_points: 0,
    p_priority: 100,
    p_conditions: {
      requires_accountant_validation: true,
      annual_turnover_ceiling_minor: ceiling,
      reversion_consecutive_years: value.reversionYears,
      option_minimum_years: value.optionYears,
      option_effect_delay_days: value.delayDays,
    },
    p_legal_reference: value.legalReference,
    p_effective_from: value.effectiveFrom,
    p_effective_to: null,
    p_change_reason: value.changeReason,
    p_idempotency_key: value.key,
    p_correlation_id: randomUUID(),
  });
  if (result.error) return vatStatusRefusal(result.error);
  if (!proposed.safeParse(result.data).success) return { status: "error", reason: "FAILED" };
  revalidatePath(`/${value.locale}/administration/statuts-tva`);
  return { status: "success" };
}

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
