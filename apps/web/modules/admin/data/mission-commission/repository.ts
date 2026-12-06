import "server-only";
import { z } from "zod";
import { hasPlatformRole, loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import {
  decideMissionCommissionRuleSchema,
  missionCommissionDashboardSchema,
  missionCommissionFailure,
  proposeMissionCommissionRuleSchema,
  type MissionCommissionDashboard,
  type MissionCommissionFailure,
} from "./model";

type Result<T> = { status: "success"; value: T } | { status: "error"; reason: MissionCommissionFailure };
type RpcClient = { rpc: (name: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }> };

const writeRoles = ["SUPER_ADMIN", "FINANCE_MANAGER"] as const;

/** Reference example of the V2 proposal (10 000 MAD HT, 300 MAD of fees), computed by the database. */
export const MISSION_COMMISSION_EXAMPLE = { priceExTaxMinor: 1_000_000, feesMinor: 30_000 } as const;

export async function loadMissionCommissionDashboard(client: RpcClient): Promise<Result<MissionCommissionDashboard>> {
  const response = await client.rpc("get_mission_commission_rules_v2", {
    p_example_price_minor: MISSION_COMMISSION_EXAMPLE.priceExTaxMinor,
    p_example_fees_minor: MISSION_COMMISSION_EXAMPLE.feesMinor,
  });
  if (response.error) return { status: "error", reason: missionCommissionFailure(response.error) };
  const parsed = missionCommissionDashboardSchema.safeParse(response.data);
  return parsed.success ? { status: "success", value: parsed.data } : { status: "error", reason: "UNAVAILABLE" };
}

async function writer(): Promise<{ status: "ok"; client: RpcClient } | { status: "error"; reason: MissionCommissionFailure }> {
  const access = await loadMyPlatformAccess();
  if (access.status === "error") return { status: "error", reason: access.reason === "UNAUTHENTICATED" ? "UNAUTHENTICATED" : "UNAVAILABLE" };
  if (!hasPlatformRole(access.roles, writeRoles)) return { status: "error", reason: "FORBIDDEN" };
  if (!access.requirementSatisfied) return { status: "error", reason: "MFA_REQUIRED" };
  return { status: "ok", client: access.client as unknown as RpcClient };
}

export async function proposeMissionCommissionRule(input: unknown): Promise<Result<{ ruleVersionId: string; version: number }>> {
  const parsed = proposeMissionCommissionRuleSchema.safeParse(input);
  if (!parsed.success) {
    const sharesIssue = parsed.error.issues.some((issue) => issue.message === "SHARES_MUST_TOTAL_100" || issue.message === "CASE_RULE");
    return { status: "error", reason: sharesIssue ? "SHARES_NOT_100" : "VALIDATION" };
  }
  const access = await writer();
  if (access.status === "error") return access;
  const value = parsed.data;
  const response = await access.client.rpc("propose_mission_commission_rule_v2", {
    p_commission_rate_bps: value.commissionRateBps,
    p_provider_client_commission_rate_bps: value.providerClientCommissionRateBps,
    p_cases: value.cases,
    p_fee_categories: value.feeCategories,
    p_effective_from: value.effectiveFrom,
    p_reason: value.reason,
    p_idempotency_key: value.idempotencyKey,
  });
  if (response.error) return { status: "error", reason: missionCommissionFailure(response.error) };
  const output = z.object({ outcome: z.literal("MISSION_COMMISSION_RULE_PROPOSED"), rule_version_id: z.string().uuid(), version: z.number().int() }).safeParse(response.data);
  return output.success ? { status: "success", value: { ruleVersionId: output.data.rule_version_id, version: output.data.version } } : { status: "error", reason: "UNAVAILABLE" };
}

export async function decideMissionCommissionRule(input: unknown): Promise<Result<{ outcome: "MISSION_COMMISSION_RULE_APPROVED" | "MISSION_COMMISSION_RULE_REJECTED" }>> {
  const parsed = decideMissionCommissionRuleSchema.safeParse(input);
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const access = await writer();
  if (access.status === "error") return access;
  const value = parsed.data;
  const response = await access.client.rpc("decide_mission_commission_rule_v2", {
    p_rule_version_id: value.ruleVersionId,
    p_content_hash: value.contentHash,
    p_approve: value.approve,
    p_reason: value.reason,
    p_idempotency_key: value.idempotencyKey,
  });
  if (response.error) return { status: "error", reason: missionCommissionFailure(response.error) };
  const output = z.object({ outcome: z.enum(["MISSION_COMMISSION_RULE_APPROVED", "MISSION_COMMISSION_RULE_REJECTED"]) }).passthrough().safeParse(response.data);
  return output.success ? { status: "success", value: { outcome: output.data.outcome } } : { status: "error", reason: "UNAVAILABLE" };
}
