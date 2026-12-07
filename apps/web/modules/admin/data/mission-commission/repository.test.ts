import { beforeEach, describe, expect, it, vi } from "vitest";
import { decideMissionCommissionRule, loadMissionCommissionDashboard, proposeMissionCommissionRule } from "./repository";
import { missionCommissionFailure, percentToBasisPoints } from "./model";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/modules/shared/lib/account-security/platform-access", () => ({
  loadMyPlatformAccess: mocks.access,
  hasPlatformRole: (roles: Set<string>, allowed: readonly string[]) => allowed.some((role) => roles.has(role)),
}));

const id = "11111111-1111-4111-8111-111111111111";
const key = "22222222-2222-4222-8222-222222222222";
const hash = "a".repeat(64);
const cases = {
  A: { franchisee: "1", neoxa_jalil: "1", asma_matricia: "1", inviting_provider: "0", denominator: "3" },
  B: { franchisee: "2", neoxa_jalil: "5", asma_matricia: "5", inviting_provider: "0", denominator: "12" },
  C: { franchisee: "2", neoxa_jalil: "5", asma_matricia: "5", inviting_provider: "0", denominator: "12" },
  D: { franchisee: "0", neoxa_jalil: "1", asma_matricia: "1", inviting_provider: "0", denominator: "2" },
  E: { franchisee: "1", neoxa_jalil: "1", asma_matricia: "0", inviting_provider: "0", denominator: "2" },
  F: { franchisee: "0", neoxa_jalil: "1", asma_matricia: "1", inviting_provider: "0", denominator: "2" },
  F_FRANCHISE: { franchisee: "2", neoxa_jalil: "5", asma_matricia: "5", inviting_provider: "0", denominator: "12" },
  PRIME: { franchisee: "0", neoxa_jalil: "5", asma_matricia: "5", inviting_provider: "2", denominator: "12" },
  PRIME_FRANCHISE: { franchisee: "2", neoxa_jalil: "4", asma_matricia: "4", inviting_provider: "2", denominator: "12" },
};
const proposal = (override: Record<string, unknown> = {}) => ({
  commissionRateBps: 2000, providerClientCommissionRateBps: 1000, cases, feeCategories: ["PAYMENT_FEE"], effectiveFrom: "2026-12-07T00:00:00+01:00",
  reason: "Nouvelle version de test", idempotencyKey: key, ...override,
});
const authorized = (roles = ["FINANCE_MANAGER"], satisfied = true) => ({ status: "ok" as const, client: { rpc: mocks.rpc }, roles: new Set(roles), requirementSatisfied: satisfied });

beforeEach(() => {
  mocks.access.mockReset().mockResolvedValue(authorized());
  mocks.rpc.mockReset().mockResolvedValue({ data: { outcome: "MISSION_COMMISSION_RULE_PROPOSED", rule_version_id: id, version: 2 }, error: null });
});

describe("mission commission repository", () => {
  it("converts percentages to basis points without floats", () => {
    expect(percentToBasisPoints("20")).toBe(2000);
    expect(percentToBasisPoints("12,5")).toBe(1250);
    expect(percentToBasisPoints("100")).toBe(10_000);
    expect(percentToBasisPoints("100.01")).toBeNull();
    expect(percentToBasisPoints("-1")).toBeNull();
  });

  it("proposes a validated version through the server RPC", async () => {
    await expect(proposeMissionCommissionRule(proposal())).resolves.toEqual({ status: "success", value: { ruleVersionId: id, version: 2 } });
    expect(mocks.rpc).toHaveBeenCalledWith("propose_mission_commission_rule_v2", expect.objectContaining({
      p_commission_rate_bps: 2000, p_provider_client_commission_rate_bps: 1000, p_fee_categories: ["PAYMENT_FEE"], p_idempotency_key: key,
      p_cases: expect.objectContaining({ PRIME: { franchisee: 0, neoxa_jalil: 5, asma_matricia: 5, inviting_provider: 2, denominator: 12 } }),
    }));
  });

  it("refuses shares that do not total 100 % before calling the server", async () => {
    const bad = { ...cases, B: { franchisee: "2", neoxa_jalil: "5", asma_matricia: "4", inviting_provider: "0", denominator: "12" } };
    await expect(proposeMissionCommissionRule(proposal({ cases: bad }))).resolves.toEqual({ status: "error", reason: "SHARES_NOT_100" });
    const asmaInIt = { ...cases, E: { franchisee: "1", neoxa_jalil: "0", asma_matricia: "1", inviting_provider: "0", denominator: "2" } };
    await expect(proposeMissionCommissionRule(proposal({ cases: { ...cases, A: { franchisee: "1", neoxa_jalil: "1", asma_matricia: "0", inviting_provider: "1", denominator: "3" } } })))
      .resolves.toEqual({ status: "error", reason: "SHARES_NOT_100" });
    await expect(proposeMissionCommissionRule(proposal({ cases: asmaInIt }))).resolves.toEqual({ status: "error", reason: "SHARES_NOT_100" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("requires a finance role and MFA", async () => {
    mocks.access.mockResolvedValueOnce(authorized(["READ_ONLY_AUDITOR"]));
    await expect(proposeMissionCommissionRule(proposal())).resolves.toEqual({ status: "error", reason: "FORBIDDEN" });
    mocks.access.mockResolvedValueOnce(authorized(["FINANCE_MANAGER"], false));
    await expect(proposeMissionCommissionRule(proposal())).resolves.toEqual({ status: "error", reason: "MFA_REQUIRED" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("maps the independent review refusal of a decision", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "MISSION_COMMISSION_INDEPENDENT_REVIEW_REQUIRED" } });
    await expect(decideMissionCommissionRule({ ruleVersionId: id, contentHash: hash, approve: true, reason: "Validation de test", idempotencyKey: key }))
      .resolves.toEqual({ status: "error", reason: "INDEPENDENT_REVIEW_REQUIRED" });
  });

  it("maps server refusals", () => {
    expect(missionCommissionFailure({ code: "22023", message: "MISSION_COMMISSION_SHARES_MUST_TOTAL_100" })).toBe("SHARES_NOT_100");
    expect(missionCommissionFailure({ code: "22023", message: "MISSION_COMMISSION_RATE_OUT_OF_RANGE" })).toBe("RATE_OUT_OF_RANGE");
    expect(missionCommissionFailure({ code: "PT409", message: "MISSION_COMMISSION_RULE_STALE" })).toBe("STALE");
  });

  it("rejects a malformed dashboard response", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { active: null }, error: null });
    await expect(loadMissionCommissionDashboard({ rpc: mocks.rpc })).resolves.toEqual({ status: "error", reason: "UNAVAILABLE" });
    expect(mocks.rpc).toHaveBeenCalledWith("get_mission_commission_rules_v2", { p_example_price_minor: 1_000_000, p_example_fees_minor: 30_000 });
  });
});
