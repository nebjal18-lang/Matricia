import { z } from "zod";

export const missionCommissionCaseCodes = ["A", "B", "C", "D", "E", "F", "F_FRANCHISE", "PRIME", "PRIME_FRANCHISE"] as const;
export type MissionCommissionCaseCode = (typeof missionCommissionCaseCodes)[number];
export const missionCommissionReadRoles = ["SUPER_ADMIN", "MATRICIA_ADMIN", "FINANCE_MANAGER", "READ_ONLY_AUDITOR"] as const;

const minor = z.union([z.number().int(), z.string().regex(/^-?\d{1,20}$/)]).transform((value) => String(value));

const caseSchema = z.object({
  case_code: z.enum(missionCommissionCaseCodes),
  franchisee: z.number().int().min(0),
  neoxa_jalil: z.number().int().min(0),
  asma_matricia: z.number().int().min(0),
  inviting_provider: z.number().int().min(0),
  denominator: z.number().int().min(1),
});

export const missionCommissionRuleSchema = z.object({
  id: z.string().uuid(),
  version: z.number().int().positive(),
  commission_rate_bps: z.number().int().min(0).max(10_000),
  provider_client_commission_rate_bps: z.number().int().min(0).max(10_000),
  fee_categories: z.array(z.string()),
  effective_from: z.string(),
  reason: z.string(),
  content_hash: z.string().regex(/^[0-9a-f]{64}$/),
  proposed_by: z.string().uuid().nullable(),
  proposed_at: z.string(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  effective_at: z.string().nullable(),
  decided_at: z.string().nullable(),
  decision_reason: z.string().nullable(),
  self_approved_in_bootstrap: z.boolean(),
  cases: z.array(caseSchema).length(9),
});
export type MissionCommissionRule = z.infer<typeof missionCommissionRuleSchema>;

const exampleShareSchema = z.object({
  beneficiary_code: z.enum(["FRANCHISEE", "NEOXA_JALIL", "ASMA_MATRICIA", "INVITING_PROVIDER"]),
  amount_minor: minor,
});
const exampleCaseSchema = z.object({
  case_code: z.enum(missionCommissionCaseCodes),
  commission_minor: minor,
  net_commission_minor: minor,
  subcontractor_minor: minor,
  shares: z.array(exampleShareSchema).length(4),
});

export const missionCommissionDashboardSchema = z.object({
  active: missionCommissionRuleSchema.nullable(),
  example: z.object({ price_ex_tax_minor: minor, fees_minor: minor, cases: z.array(exampleCaseSchema) }),
  can_write: z.boolean(),
  versions: z.array(missionCommissionRuleSchema),
});
export type MissionCommissionDashboard = z.infer<typeof missionCommissionDashboardSchema>;

/** "20" or "12.5" percent to basis points, without floating-point arithmetic. */
export function percentToBasisPoints(value: string): number | null {
  const match = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const bps = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return bps <= 10_000 ? bps : null;
}

const share = z.coerce.number().int().min(0).max(1_000_000);
const proposalCase = z.object({ franchisee: share, neoxa_jalil: share, asma_matricia: share, inviting_provider: share, denominator: z.coerce.number().int().min(1).max(1_000_000) })
  .refine((value) => value.franchisee + value.neoxa_jalil + value.asma_matricia + value.inviting_provider === value.denominator, { message: "SHARES_MUST_TOTAL_100" });
// Same structural rules as the database: IT excludes Asma, only the bonus pays the inviter, F and PRIME have no franchisee.
const noInviter = proposalCase.refine((value) => value.inviting_provider === 0, { message: "CASE_RULE" });
const noInviterNoFranchisee = noInviter.refine((value) => value.franchisee === 0, { message: "CASE_RULE" });

export const proposeMissionCommissionRuleSchema = z.object({
  commissionRateBps: z.number().int().min(0).max(10_000),
  providerClientCommissionRateBps: z.number().int().min(0).max(10_000),
  cases: z.object({
    A: noInviter, B: noInviter, C: noInviter, D: noInviter,
    E: noInviter.refine((value) => value.asma_matricia === 0, { message: "CASE_RULE" }),
    F: noInviterNoFranchisee, F_FRANCHISE: noInviter,
    PRIME: proposalCase.refine((value) => value.franchisee === 0, { message: "CASE_RULE" }), PRIME_FRANCHISE: proposalCase,
  }),
  feeCategories: z.array(z.string().regex(/^[A-Z][A-Z0-9_]{2,63}$/)).min(1).max(20)
    .refine((values) => new Set(values).size === values.length, { message: "DUPLICATE_FEE" }),
  effectiveFrom: z.string().datetime({ offset: true }),
  reason: z.string().trim().min(10).max(1000),
  idempotencyKey: z.string().uuid(),
});
export type ProposeMissionCommissionRuleInput = z.infer<typeof proposeMissionCommissionRuleSchema>;

export const decideMissionCommissionRuleSchema = z.object({
  ruleVersionId: z.string().uuid(),
  contentHash: z.string().regex(/^[0-9a-f]{64}$/),
  approve: z.boolean(),
  reason: z.string().trim().min(10).max(1000),
  idempotencyKey: z.string().uuid(),
});
export type DecideMissionCommissionRuleInput = z.infer<typeof decideMissionCommissionRuleSchema>;

export type MissionCommissionFailure =
  | "UNAUTHENTICATED" | "FORBIDDEN" | "MFA_REQUIRED" | "VALIDATION" | "RATE_OUT_OF_RANGE" | "SHARES_NOT_100"
  | "INDEPENDENT_REVIEW_REQUIRED" | "STALE" | "ALREADY_DECIDED" | "UNAVAILABLE";

export function missionCommissionFailure(error: { code?: string; message?: string } | null | undefined): MissionCommissionFailure {
  const message = error?.message ?? "";
  if (message.includes("MISSION_COMMISSION_RATE_OUT_OF_RANGE")) return "RATE_OUT_OF_RANGE";
  if (message.includes("MISSION_COMMISSION_SHARES_MUST_TOTAL_100")) return "SHARES_NOT_100";
  if (message.includes("MISSION_COMMISSION_INDEPENDENT_REVIEW_REQUIRED")) return "INDEPENDENT_REVIEW_REQUIRED";
  if (message.includes("MISSION_COMMISSION_RULE_ALREADY_DECIDED")) return "ALREADY_DECIDED";
  if (message.includes("MISSION_COMMISSION_RULE_STALE") || error?.code === "PT409") return "STALE";
  if (error?.code === "22023") return "VALIDATION";
  if (error?.code === "42501") return "FORBIDDEN";
  if (error?.code === "PGRST301" || error?.code === "PGRST303") return "UNAUTHENTICATED";
  return "UNAVAILABLE";
}
