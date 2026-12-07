import { z } from "zod";
import { domainIds, type PrediagnosticRules, type Thresholds } from "@matricia/prediagnostic-engine";

/** Platform roles that may read the prediagnostic rules (RLS: private.prediagnostic_rules_read_access). */
export const prediagnosticRulesReadRoles = ["SUPER_ADMIN", "MATRICIA_ADMIN", "LIBRARY_MANAGER", "READ_ONLY_AUDITOR"] as const;
/** Platform roles that may propose or decide a version (private.prediagnostic_rules_governor_v1, MFA required). */
export const prediagnosticRulesWriteRoles = ["SUPER_ADMIN", "MATRICIA_ADMIN", "LIBRARY_MANAGER"] as const;

export const prediagnosticRulesFailures = [
  "UNAUTHENTICATED", "FORBIDDEN", "MFA_REQUIRED", "VALIDATION", "INVALID_RULES", "UNKNOWN_SERVICES", "VERSION_CONFLICT",
  "PENDING_EXISTS", "SELF_APPROVAL", "ALREADY_DECIDED", "NOT_FOUND", "UNAVAILABLE",
] as const;
export type PrediagnosticRulesFailure = typeof prediagnosticRulesFailures[number];

/** Database error to a screen outcome; the message text is never shown. */
export function prediagnosticRulesFailure(error: { code?: string; message?: string } | null | undefined): PrediagnosticRulesFailure {
  const message = error?.message ?? "";
  if (message.includes("PREDIAGNOSTIC_SELF_APPROVAL_DENIED")) return "SELF_APPROVAL";
  if (message.includes("PREDIAGNOSTIC_RULES_UNKNOWN_SERVICES")) return "UNKNOWN_SERVICES";
  if (message.includes("PREDIAGNOSTIC_RULES_INVALID")) return "INVALID_RULES";
  if (error?.code === "42501") return "FORBIDDEN";
  if (error?.code === "PT409") return "VERSION_CONFLICT";
  if (error?.code === "P0002") return "NOT_FOUND";
  if (error?.code === "55000") return message.includes("ALREADY_DECIDED") ? "ALREADY_DECIDED" : "PENDING_EXISTS";
  if (error?.code === "22023") return "VALIDATION";
  return "UNAVAILABLE";
}

export const thresholdKeys = ["netScore", "netMargin", "probableMin", "minQuestions", "maxQuestions", "maxNeeds", "generalDomainThreshold"] as const satisfies readonly (keyof Thresholds)[];

/** Thresholds edited on screen; the engine validator checks how they relate before anything is proposed. */
export const thresholdsSchema = z.object({
  netScore: z.number().int().min(2).max(20),
  netMargin: z.number().int().min(1).max(10),
  probableMin: z.number().int().min(1).max(19),
  minQuestions: z.number().int().min(1).max(30),
  maxQuestions: z.number().int().min(1).max(30),
  maxNeeds: z.number().int().min(1).max(5),
  generalDomainThreshold: z.number().int().min(1).max(20),
}).strict();

/** Envelope of an imported rules document; the content itself is checked by the engine validator and the database. */
export const rulesDocumentSchema = z.object({
  schema: z.literal("matricia.prediagnostic.rules"),
  version: z.number().int().min(1),
  domains: z.array(z.object({ id: z.enum(domainIds) }).passthrough()).length(domainIds.length),
}).passthrough();

const reasonSchema = z.string().trim().min(10).max(1000);
const effectiveFromSchema = z.string().datetime({ offset: true });
const keySchema = z.string().regex(/^[0-9a-f]{64}$/u);

export const proposeRulesSchema = z.object({ rules: z.unknown(), effectiveFrom: effectiveFromSchema, reason: reasonSchema, idempotencyKey: keySchema }).strict();
export const decideRulesSchema = z.object({
  ruleVersionId: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  effectiveAt: effectiveFromSchema.nullable(),
  reason: reasonSchema,
  idempotencyKey: keySchema,
}).strict();

export type RuleVersionStatus = "PENDING" | "APPROVED" | "SCHEDULED" | "REJECTED" | "SUPERSEDED";

export type RuleVersionRow = {
  id: string;
  version: number;
  contentHash: string;
  effectiveFrom: string;
  reason: string;
  proposedAt: string;
  proposedByMe: boolean;
  decision: { decision: "APPROVED" | "REJECTED"; effectiveAt: string | null; reason: string; decidedAt: string; decidedByMe: boolean } | null;
  status: RuleVersionStatus;
};

export type PrediagnosticRulesDashboard = {
  versions: RuleVersionRow[];
  /** Version visitors get now. */
  live: { version: number; rules: PrediagnosticRules } | null;
  canWrite: boolean;
};

/** Status of each version: the latest approved one already effective is live, older approved ones are superseded. */
export function versionStatuses(rows: Omit<RuleVersionRow, "status">[], now: Date): RuleVersionRow[] {
  const liveVersion = rows
    .filter((row) => row.decision?.decision === "APPROVED" && row.decision.effectiveAt && Date.parse(row.decision.effectiveAt) <= now.getTime())
    .reduce<number | null>((best, row) => (best === null || row.version > best ? row.version : best), null);
  return rows.map((row) => {
    let status: RuleVersionStatus;
    if (!row.decision) status = "PENDING";
    else if (row.decision.decision === "REJECTED") status = "REJECTED";
    else if (row.version === liveVersion) status = "APPROVED";
    else if (row.decision.effectiveAt && Date.parse(row.decision.effectiveAt) > now.getTime()) status = "SCHEDULED";
    else status = "SUPERSEDED";
    return { ...row, status };
  }).sort((a, b) => b.version - a.version);
}
