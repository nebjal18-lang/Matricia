import "server-only";
import { z } from "zod";
import { validatePrediagnosticRules, type PrediagnosticRules, type Thresholds } from "@matricia/prediagnostic-engine";
import servicesSource from "@/modules/public/data/catalogue/services.json";
import { hasPlatformRole, loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import {
  decideRulesSchema,
  prediagnosticRulesFailure,
  prediagnosticRulesWriteRoles,
  proposeRulesSchema,
  rulesDocumentSchema,
  versionStatuses,
  type PrediagnosticRulesDashboard,
  type PrediagnosticRulesFailure,
} from "./model";

type Result<T> = { status: "success"; value: T } | { status: "error"; reason: PrediagnosticRulesFailure; issues?: string[] };
type QueryResult = PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }>;
type Client = {
  rpc: (name: string, args?: Record<string, unknown>) => QueryResult;
  from: (table: string) => { select: (columns: string) => { order: (column: string, options: { ascending: boolean }) => { limit: (count: number) => QueryResult } } };
};

const versionRow = z.object({
  id: z.string().uuid(),
  version: z.number().int(),
  content_hash: z.string(),
  effective_from: z.string(),
  reason: z.string(),
  proposed_at: z.string(),
  proposed_by: z.string().uuid().nullable(),
});
const decisionRow = z.object({
  rule_version_id: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  effective_at: z.string().nullable(),
  reason: z.string(),
  decided_at: z.string(),
  decided_by: z.string().uuid().nullable(),
});

/** Library code -> service codes of the public catalogue projection, for the engine validator. */
function catalogueByLibrary(): Map<string, string[]> {
  const catalogue = new Map<string, string[]>();
  for (const service of servicesSource) catalogue.set(service.library, [...(catalogue.get(service.library) ?? []), service.code]);
  return catalogue;
}

/** Readable issues of a rules document, empty when it may be proposed. */
export function prediagnosticRulesIssues(rules: unknown): string[] {
  const envelope = rulesDocumentSchema.safeParse(rules);
  if (!envelope.success) return ["schema, version or domains invalid"];
  try {
    return validatePrediagnosticRules(rules as PrediagnosticRules, catalogueByLibrary());
  } catch {
    return ["document structure invalid"];
  }
}

export async function loadPrediagnosticRulesDashboard(): Promise<Result<PrediagnosticRulesDashboard>> {
  const access = await loadMyPlatformAccess();
  if (access.status === "error") return { status: "error", reason: access.reason === "UNAUTHENTICATED" ? "UNAUTHENTICATED" : "UNAVAILABLE" };
  const client = access.client as unknown as Client;
  const [versions, decisions, live] = await Promise.all([
    client.from("prediagnostic_rule_versions").select("id,version,content_hash,effective_from,reason,proposed_at,proposed_by").order("version", { ascending: false }).limit(50),
    client.from("prediagnostic_rule_decisions").select("rule_version_id,decision,effective_at,reason,decided_at,decided_by").order("decided_at", { ascending: false }).limit(50),
    client.rpc("get_prediagnostic_rules_v1"),
  ]);
  if (versions.error || decisions.error) return { status: "error", reason: prediagnosticRulesFailure(versions.error ?? decisions.error) };
  const parsedVersions = z.array(versionRow).safeParse(versions.data);
  const parsedDecisions = z.array(decisionRow).safeParse(decisions.data);
  const parsedLive = z.object({ version: z.number().int(), rules: z.record(z.string(), z.unknown()) }).nullable().safeParse(live.error ? null : live.data);
  if (!parsedVersions.success || !parsedDecisions.success || !parsedLive.success) return { status: "error", reason: "UNAVAILABLE" };
  const byVersion = new Map(parsedDecisions.data.map((decision) => [decision.rule_version_id, decision]));
  const rows = versionStatuses(parsedVersions.data.map((row) => {
    const decision = byVersion.get(row.id);
    return {
      id: row.id,
      version: row.version,
      contentHash: row.content_hash,
      effectiveFrom: row.effective_from,
      reason: row.reason,
      proposedAt: row.proposed_at,
      proposedByMe: row.proposed_by === access.userId,
      decision: decision ? {
        decision: decision.decision,
        effectiveAt: decision.effective_at,
        reason: decision.reason,
        decidedAt: decision.decided_at,
        decidedByMe: decision.decided_by === access.userId,
      } : null,
    };
  }), new Date());
  return {
    status: "success",
    value: {
      versions: rows,
      live: parsedLive.data ? { version: parsedLive.data.version, rules: parsedLive.data.rules as unknown as PrediagnosticRules } : null,
      canWrite: hasPlatformRole(access.roles, prediagnosticRulesWriteRoles) && access.requirementSatisfied,
    },
  };
}

async function writer(): Promise<{ status: "ok"; client: Client } | { status: "error"; reason: PrediagnosticRulesFailure }> {
  const access = await loadMyPlatformAccess();
  if (access.status === "error") return { status: "error", reason: access.reason === "UNAUTHENTICATED" ? "UNAUTHENTICATED" : "UNAVAILABLE" };
  if (!hasPlatformRole(access.roles, prediagnosticRulesWriteRoles)) return { status: "error", reason: "FORBIDDEN" };
  if (!access.requirementSatisfied) return { status: "error", reason: "MFA_REQUIRED" };
  return { status: "ok", client: access.client as unknown as Client };
}

/** Live rules with new thresholds, as the next version. */
export function rulesWithThresholds(live: PrediagnosticRules, thresholds: Thresholds, nextVersion: number): PrediagnosticRules {
  return { ...live, version: nextVersion, thresholds: { ...live.thresholds, ...thresholds } };
}

export async function proposePrediagnosticRules(input: unknown): Promise<Result<{ ruleVersionId: string; version: number }>> {
  const parsed = proposeRulesSchema.safeParse(input);
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const issues = prediagnosticRulesIssues(parsed.data.rules);
  if (issues.length) return { status: "error", reason: "INVALID_RULES", issues: issues.slice(0, 20) };
  const access = await writer();
  if (access.status === "error") return access;
  const response = await access.client.rpc("propose_prediagnostic_rule_version", {
    p_rules: parsed.data.rules,
    p_effective_from: parsed.data.effectiveFrom,
    p_reason: parsed.data.reason,
    p_idempotency_key: parsed.data.idempotencyKey,
  });
  if (response.error) return { status: "error", reason: prediagnosticRulesFailure(response.error) };
  const output = z.object({ outcome: z.literal("PREDIAGNOSTIC_RULES_PROPOSED"), rule_version_id: z.string().uuid(), version: z.number().int() }).passthrough().safeParse(response.data);
  return output.success ? { status: "success", value: { ruleVersionId: output.data.rule_version_id, version: output.data.version } } : { status: "error", reason: "UNAVAILABLE" };
}

export async function decidePrediagnosticRules(input: unknown): Promise<Result<{ decision: "APPROVED" | "REJECTED" }>> {
  const parsed = decideRulesSchema.safeParse(input);
  if (!parsed.success || (parsed.data.decision === "REJECTED" && parsed.data.effectiveAt !== null)) return { status: "error", reason: "VALIDATION" };
  const access = await writer();
  if (access.status === "error") return access;
  const response = await access.client.rpc("decide_prediagnostic_rule_version", {
    p_rule_version_id: parsed.data.ruleVersionId,
    p_decision: parsed.data.decision,
    p_reason: parsed.data.reason,
    p_effective_at: parsed.data.effectiveAt,
    p_idempotency_key: parsed.data.idempotencyKey,
  });
  if (response.error) return { status: "error", reason: prediagnosticRulesFailure(response.error) };
  const output = z.object({ outcome: z.literal("PREDIAGNOSTIC_RULES_DECIDED"), decision: z.enum(["APPROVED", "REJECTED"]) }).passthrough().safeParse(response.data);
  return output.success ? { status: "success", value: { decision: output.data.decision } } : { status: "error", reason: "UNAVAILABLE" };
}

type SingleClient = { from: (table: string) => { select: (columns: string) => { eq: (column: string, value: number) => { maybeSingle: () => QueryResult } } } };

/** Rules of one version (published, pending or past), for the simulator. */
export async function loadPrediagnosticRuleVersion(version: number): Promise<PrediagnosticRules | null> {
  if (!Number.isInteger(version) || version < 1) return null;
  const access = await loadMyPlatformAccess();
  if (access.status === "error") return null;
  const response = await (access.client as unknown as SingleClient).from("prediagnostic_rule_versions").select("rules").eq("version", version).maybeSingle();
  if (response.error || !response.data) return null;
  const parsed = z.object({ rules: rulesDocumentSchema }).safeParse(response.data);
  return parsed.success ? parsed.data.rules as unknown as PrediagnosticRules : null;
}

const measureSchema = z.object({
  period_days: z.number().int(),
  follow_days: z.number().int(),
  saved: z.number().int(),
  needs: z.array(z.object({
    service: z.string(),
    level: z.enum(["NET", "PROBABLE"]),
    detected: z.number().int(),
    same_service: z.number().int(),
    other_service: z.number().int(),
    no_request: z.number().int(),
  })).max(500),
  questions: z.array(z.object({ question: z.string(), answered: z.number().int(), unknown: z.number().int(), none: z.number().int() })).max(20),
});
export type PrediagnosticMeasure = z.infer<typeof measureSchema>;

/** Counts over the prediagnostics saved by clients (get_prediagnostic_measure_v1); null when unavailable. */
export async function loadPrediagnosticMeasure(periodDays: number): Promise<PrediagnosticMeasure | null> {
  const access = await loadMyPlatformAccess();
  if (access.status === "error") return null;
  const response = await (access.client as unknown as Client).rpc("get_prediagnostic_measure_v1", { p_period_days: periodDays, p_follow_days: 60 });
  if (response.error) return null;
  const parsed = measureSchema.safeParse(response.data);
  return parsed.success ? parsed.data : null;
}
