import { z } from "zod";

const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);
const minor = z.string().regex(/^(0|[1-9]\d{0,15})$/u);

export const vatDeclarationStatuses = ["EXEMPT", "LIABLE"] as const;
export const vatPersonKinds = ["NATURAL_PERSON", "LEGAL_ENTITY"] as const;
export const vatLiabilityBases = ["LEGAL_ENTITY", "TURNOVER_ABOVE_CEILING", "OPTION"] as const;

/** Refusals raised by the VAT status commands, shown as their own message. */
export const vatStatusRefusals = [
  "VAT_STATUS_DECLARATION_INVALID",
  "VAT_STATUS_EVIDENCE_REQUIRED",
  "VAT_STATUS_EVIDENCE_NOT_CLEAN",
  "VAT_STATUS_DECLARATION_PENDING",
  "VAT_STATUS_BACKDATED",
  "VAT_STATUS_PROVIDER_SCOPE_DENIED",
  "VAT_STATUS_FINANCE_AAL2_REQUIRED",
  "VAT_STATUS_DECISION_DENIED",
  "VAT_STATUS_DECISION_INVALID",
  "VAT_STATUS_ALREADY_DECIDED",
  "VAT_STATUS_STALE",
  "VAT_EXEMPTION_RULE_UNAVAILABLE",
  "VAT_EXEMPTION_TURNOVER_HISTORY_INCOMPLETE",
  "VAT_EXEMPTION_TURNOVER_ABOVE_CEILING",
  "VAT_OPTION_MINIMUM_PERIOD",
  "VAT_OPTION_EFFECT_DELAY",
  "VAT_STATUS_END_INVALID",
  "VAT_STATUS_ALREADY_ENDED",
  "VAT_STATUS_END_NOT_APPLICABLE",
  "INVALID_MOROCCO_TAX_RULE",
  "VAT_EXEMPTION_CONDITIONS_REQUIRED",
  "MOROCCO_TAX_PROPOSAL_DENIED",
] as const;
export type VatStatusRefusal = (typeof vatStatusRefusals)[number] | "FAILED";
export type VatStatusActionState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; reason: VatStatusRefusal };

export function vatStatusRefusal(error: { message?: string } | null | undefined): VatStatusActionState {
  return { status: "error", reason: vatStatusRefusals.find((code) => code === error?.message) ?? "FAILED" };
}

const turnover = z.array(z.object({ year: z.number().int(), turnover_minor: minor })).max(5);

const declaration = z.object({
  id: uuid,
  version: z.number().int().positive(),
  status: z.enum(vatDeclarationStatuses),
  person_kind: z.enum(vatPersonKinds),
  liability_basis: z.enum(vatLiabilityBases).nullable(),
  effective_from: isoDate,
  option_filed_on: isoDate.nullable(),
  previously_liable: z.boolean(),
  turnover_history: turnover,
  evidence_document_version_id: uuid,
  declared_at: z.string(),
  decision: z.enum(["VALIDATED", "REJECTED"]).nullable(),
  valid_until: isoDate.nullable(),
  reason: z.string().nullable(),
  ending_reason: z.string().nullable(),
});

export const providerVatStatusSchema = z.object({
  can_declare: z.boolean(),
  today: isoDate,
  current_status: z.enum(vatDeclarationStatuses).nullable(),
  blocked_reason: z.string().nullable(),
  ceiling_minor: minor.nullable(),
  declarations: z.array(declaration),
  evidence_options: z.array(z.object({ id: uuid, code: z.string(), version_number: z.number().int().positive() })),
});
export type ProviderVatStatus = z.infer<typeof providerVatStatusSchema>;

export const providerVatReviewsSchema = z.object({
  exemption_rule: z
    .object({
      id: uuid,
      version: z.number(),
      status: z.string(),
      effective_from: isoDate,
      ceiling_minor: minor,
      reversion_years: z.string(),
      option_years: z.string(),
      option_delay_days: z.string(),
    })
    .nullable(),
  pending_count: z.number().int().nonnegative(),
  items: z.array(
    declaration.extend({
      provider_organization_id: uuid,
      provider_name: z.string(),
      content_hash: z.string().regex(/^[0-9a-f]{64}$/u),
      declared_by_me: z.boolean(),
      validation_reference: z.string().nullable(),
      can_end: z.boolean(),
    }),
  ),
});
export type ProviderVatReviews = z.infer<typeof providerVatReviewsSchema>;

/** Validated periods served with the quote tax policies; the database stays the authority. */
export const providerVatPeriodsSchema = z
  .object({
    exemption_category_code: z.string(),
    periods: z.array(z.object({ starts_on: isoDate, ends_on: isoDate.nullable(), regime: z.enum(["EXEMPT", "LIABLE", "EXPIRED"]) })),
  })
  .transform((value) => ({
    exemptionCategory: value.exemption_category_code,
    periods: value.periods.map((period) => ({ startsOn: period.starts_on, endsOn: period.ends_on, regime: period.regime })),
  }));

/** Dirhams typed by a person, converted to centimes without any floating point. */
export function dirhamsToMinor(value: string): string | null {
  const match = /^(\d{1,13})(?:[.,](\d{1,2}))?$/u.exec(value.replace(/\s/gu, ""));
  if (!match) return null;
  return BigInt(`${match[1]}${(match[2] ?? "").padEnd(2, "0")}`).toString();
}

export const vatDeclarationInput = z.object({
  organizationId: uuid,
  locale: z.enum(["fr", "ar"]),
  key: uuid,
  situation: z.enum(["EXEMPT", "LEGAL_ENTITY", "TURNOVER_ABOVE_CEILING", "OPTION"]),
  effectiveFrom: isoDate,
  optionFiledOn: z.union([isoDate, z.literal("")]),
  evidenceId: uuid,
});

export const vatEndingInput = z.object({
  locale: z.enum(["fr", "ar"]),
  declarationId: uuid,
  contentHash: z.string().regex(/^[0-9a-f]{64}$/u),
  key: uuid,
  endsOn: isoDate,
  reference: z.string().trim().min(3).max(500),
  reason: z.string().trim().min(10).max(1000),
});

export const vatRuleProposalInput = z.object({
  locale: z.enum(["fr", "ar"]),
  key: uuid,
  ceiling: z.string().trim().min(1),
  reversionYears: z.string().regex(/^[1-5]$/u),
  optionYears: z.string().regex(/^[1-5]$/u),
  delayDays: z.string().regex(/^\d{1,3}$/u),
  effectiveFrom: isoDate,
  legalReference: z.string().trim().min(10).max(1000),
  changeReason: z.string().trim().min(10).max(1000),
});

export const vatDecisionInput = z
  .object({
    locale: z.enum(["fr", "ar"]),
    declarationId: uuid,
    contentHash: z.string().regex(/^[0-9a-f]{64}$/u),
    key: uuid,
    decision: z.enum(["VALIDATED", "REJECTED"]),
    validUntil: z.union([isoDate, z.literal("")]),
    reference: z.string().trim().min(3).max(500),
    reason: z.string().trim().min(10).max(1000),
  });
