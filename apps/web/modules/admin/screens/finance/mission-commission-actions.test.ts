import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ propose: vi.fn(), decide: vi.fn(), revalidatePath: vi.fn(), redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/modules/admin/data/mission-commission/repository", () => ({ proposeMissionCommissionRule: mocks.propose, decideMissionCommissionRule: mocks.decide }));

import { decideMissionCommissionRuleAction, proposeMissionCommissionRuleAction } from "./mission-commission-actions";

const form = (values: Record<string, string>) => { const data = new FormData(); for (const [key, value] of Object.entries(values)) data.set(key, value); return data; };
const proposal = (change: Record<string, string> = {}) => form({ locale: "fr", rate: "20", providerClientRate: "10", effectiveFrom: "2027-01-01", "A.franchisee": "1", "A.neoxa_jalil": "1", "A.asma_matricia": "1", "A.denominator": "3", feeCategories: "bank, tax", reason: "Nouvelle grille", idempotencyKey: "k1", ...change });
const goneTo = () => mocks.redirect.mock.calls.at(-1)?.[0] as string;

describe("mission commission rule actions", () => {
  beforeEach(() => {
    mocks.propose.mockReset().mockResolvedValue({ status: "success", value: {} });
    mocks.decide.mockReset();
    mocks.revalidatePath.mockReset();
    // The real redirect stops the action: the mock must stop it too.
    mocks.redirect.mockReset().mockImplementation((path: string) => { throw new Error(`REDIRECT ${path}`); });
  });

  it("turns percentages into basis points and the date into midnight, Casablanca time", async () => {
    await expect(proposeMissionCommissionRuleAction(proposal())).rejects.toThrow("REDIRECT");
    const sent = mocks.propose.mock.calls[0]![0];
    expect(sent).toMatchObject({ commissionRateBps: 2000, providerClientCommissionRateBps: 1000, effectiveFrom: "2027-01-01T00:00:00+00:00", feeCategories: ["BANK", "TAX"], idempotencyKey: "k1" });
    expect(sent.cases.A).toEqual({ franchisee: "1", neoxa_jalil: "1", asma_matricia: "1", inviting_provider: "0", denominator: "3" });
    expect(goneTo()).toBe("/fr/administration/finance/regle-commission?resultat=PROPOSED#resultat");
  });

  it("keeps the offset Morocco had on that date, and refuses a day that does not exist", async () => {
    await expect(proposeMissionCommissionRuleAction(proposal({ effectiveFrom: "2024-11-01" }))).rejects.toThrow("REDIRECT");
    expect(mocks.propose.mock.calls[0]![0].effectiveFrom).toBe("2024-11-01T00:00:00+01:00");
    mocks.propose.mockClear();
    await expect(proposeMissionCommissionRuleAction(proposal({ effectiveFrom: "2027-02-30" }))).rejects.toThrow("REDIRECT");
    expect(mocks.propose).not.toHaveBeenCalled();
    expect(goneTo()).toContain("resultat=VALIDATION");
  });

  it.each([[{ rate: "120" }, "RATE_OUT_OF_RANGE"], [{ providerClientRate: "abc" }, "RATE_OUT_OF_RANGE"], [{ effectiveFrom: "01/01/2027" }, "VALIDATION"]] as [Record<string, string>, string][])("stops %o before the database", async (change, code) => {
    await expect(proposeMissionCommissionRuleAction(proposal(change))).rejects.toThrow("REDIRECT");
    expect(mocks.propose).not.toHaveBeenCalled();
    expect(goneTo()).toContain(`resultat=${code}`);
  });

  it("shows the refusal reason given by the database", async () => {
    mocks.propose.mockResolvedValue({ status: "error", reason: "FORBIDDEN" });
    await expect(proposeMissionCommissionRuleAction(proposal({ locale: "ar" }))).rejects.toThrow("REDIRECT");
    expect(goneTo()).toBe("/ar/administration/finance/regle-commission?resultat=FORBIDDEN#resultat");
  });

  it.each([["approve", true, "MISSION_COMMISSION_RULE_APPROVED", "APPROVED"], ["reject", false, "MISSION_COMMISSION_RULE_REJECTED", "REJECTED"]])("records the decision %s", async (decision, approve, outcome, shown) => {
    mocks.decide.mockResolvedValue({ status: "success", value: { outcome } });
    await expect(decideMissionCommissionRuleAction(form({ locale: "fr", decision, ruleVersionId: "v", contentHash: "h", reason: "Relu et conforme", idempotencyKey: "k2" }))).rejects.toThrow("REDIRECT");
    expect(mocks.decide).toHaveBeenCalledWith({ ruleVersionId: "v", contentHash: "h", approve, reason: "Relu et conforme", idempotencyKey: "k2" });
    expect(goneTo()).toContain(`resultat=${shown}`);
  });
});
