import "server-only";
import { z } from "zod";
import { readAllPages } from "@/modules/shared/lib/data/read-pages";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const uuid = z.string().uuid(), minor = z.string().regex(/^[0-9]{1,15}$/u), code = z.enum(["PREMIUM", "GOLD", "PLATINUM"]);
const currentSchema = z.object({ plan_code: code, plan_version_id: uuid, version: z.number().int().positive(), currency: z.string().regex(/^[A-Z]{3}$/u), monthly_price_minor: minor, annual_price_minor: minor, monthly_credit_grant: minor, core_allocation_basis_points: z.number().int().min(0).max(10000), valid_from: z.string() });
const proposalSchema = z.object({ id: uuid, plan_code: code, currency: z.string().regex(/^[A-Z]{3}$/u), monthly_price_minor: minor, annual_price_minor: minor, monthly_credit_grant: minor, core_allocation_basis_points: z.number().int().min(0).max(10000), valid_from: z.string(), reason: z.string(), content_hash: z.string().regex(/^[0-9a-f]{64}$/u), status: z.enum(["DRAFT", "PUBLISHED", "REJECTED"]), created_by: uuid, created_at: z.string(), decided_by: uuid.nullable(), decided_at: z.string().nullable(), decision_reason: z.string().nullable(), published_version_id: uuid.nullable() });
export const subscriptionPlanGovernanceSchema = z.object({ actor_id: uuid, current: z.array(currentSchema).max(3), proposals: z.array(proposalSchema).max(30) });
export type SubscriptionPlanGovernance = z.infer<typeof subscriptionPlanGovernanceSchema>;
export type SubscriptionPlanFailure = "UNAUTHENTICATED" | "FORBIDDEN" | "VALIDATION" | "STALE" | "SELF_REVIEW" | "IN_USE" | "NOT_YET_EFFECTIVE" | "UNAVAILABLE";

export function subscriptionPlanFailure(error: { code?: string; message?: string } | null | undefined): SubscriptionPlanFailure {
  const message = error?.message ?? "";
  if (message.includes("INDEPENDENT_REVIEW_REQUIRED")) return "SELF_REVIEW";
  if (message.includes("SUBSCRIPTION_PLAN_VERSION_IN_USE")) return "IN_USE";
  if (message.includes("SUBSCRIPTION_PLAN_NOT_YET_EFFECTIVE")) return "NOT_YET_EFFECTIVE";
  if (error?.code === "42501") return "FORBIDDEN";
  if (error?.code === "PT409" || error?.code === "40001") return "STALE";
  if (error?.code === "22023") return "VALIDATION";
  return "UNAVAILABLE";
}

export type PlanSubscribers = { total: number; byPlan: Partial<Record<"PREMIUM" | "GOLD" | "PLATINUM", number>> };
const subscriberSchema = z.array(z.object({ subscription_plan_versions: z.object({ subscription_plans: z.object({ code }) }) }));

/** Companies whose subscription gives access today, by offer. Null when they cannot be counted: no figure is shown rather than a wrong one. */
export async function loadPlanSubscribers(): Promise<PlanSubscribers | null> {
  const client = await getSupabaseServerClient();
  const result = await readAllPages((from, to) => client.from("subscriptions").select("id,subscription_plan_versions!subscriptions_plan_version_id_fkey(subscription_plans(code))").in("status", ["TRIAL_ACTIVE", "ACTIVE", "PAST_DUE"]).order("id").range(from, to));
  const rows = subscriberSchema.safeParse(result.data);
  if (result.error || !rows.success) return null;
  const byPlan: PlanSubscribers["byPlan"] = {};
  for (const row of rows.data) { const plan = row.subscription_plan_versions.subscription_plans.code; byPlan[plan] = (byPlan[plan] ?? 0) + 1; }
  return { total: rows.data.length, byPlan };
}

export async function loadSubscriptionPlanGovernance(): Promise<{ status: "success"; value: SubscriptionPlanGovernance } | { status: "error"; reason: SubscriptionPlanFailure }> {
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { status: "error", reason: "UNAUTHENTICATED" };
  const result = await client.rpc("get_subscription_plan_governance_v1");
  if (result.error) return { status: "error", reason: subscriptionPlanFailure(result.error) };
  const parsed = subscriptionPlanGovernanceSchema.safeParse(result.data);
  return parsed.success ? { status: "success", value: parsed.data } : { status: "error", reason: "UNAVAILABLE" };
}

export type SubscriptionPlanProposalInput = { planCode: "PREMIUM" | "GOLD" | "PLATINUM"; currency: string; monthlyPriceMinor: string; annualPriceMinor: string; monthlyCreditGrant: string; coreAllocationBasisPoints: number; validFrom: string; reason: string; idempotencyKey: string };
export async function proposeSubscriptionPlan(input: SubscriptionPlanProposalInput): Promise<{ status: "success" } | { status: "error"; reason: SubscriptionPlanFailure }> {
  const client = await getSupabaseServerClient();
  const result = await client.rpc("propose_subscription_plan_version_v1", { p_plan_code: input.planCode, p_currency: input.currency, p_monthly_price_minor: input.monthlyPriceMinor, p_annual_price_minor: input.annualPriceMinor, p_monthly_credit_grant: input.monthlyCreditGrant, p_core_allocation_basis_points: input.coreAllocationBasisPoints, p_valid_from: input.validFrom, p_reason: input.reason, p_idempotency_key: input.idempotencyKey });
  if (result.error) return { status: "error", reason: subscriptionPlanFailure(result.error) };
  return z.object({ outcome: z.literal("SUBSCRIPTION_PLAN_PROPOSED") }).passthrough().safeParse(result.data).success ? { status: "success" } : { status: "error", reason: "UNAVAILABLE" };
}

export async function decideSubscriptionPlan(input: { proposalId: string; contentHash: string; approve: boolean; reason: string; idempotencyKey: string }): Promise<{ status: "success" } | { status: "error"; reason: SubscriptionPlanFailure }> {
  const client = await getSupabaseServerClient();
  const result = await client.rpc("decide_subscription_plan_version_v1", { p_proposal_id: input.proposalId, p_expected_hash: input.contentHash, p_approve: input.approve, p_reason: input.reason, p_idempotency_key: input.idempotencyKey });
  if (result.error) return { status: "error", reason: subscriptionPlanFailure(result.error) };
  const expected = input.approve ? "SUBSCRIPTION_PLAN_PUBLISHED" : "SUBSCRIPTION_PLAN_REJECTED";
  return z.object({ outcome: z.literal(expected) }).passthrough().safeParse(result.data).success ? { status: "success" } : { status: "error", reason: "UNAVAILABLE" };
}
