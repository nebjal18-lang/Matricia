import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ propose: vi.fn(), decide: vi.fn(), enable: vi.fn(), revoke: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/modules/admin/data/subscription-plans/repository", () => ({ proposeSubscriptionPlan: mocks.propose, decideSubscriptionPlan: mocks.decide }));
vi.mock("@/modules/admin/data/single-admin-bootstrap/repository", () => ({ enableSingleAdminBootstrap: mocks.enable, revokeSingleAdminBootstrap: mocks.revoke }));

import { enableSingleAdminBootstrapAction, revokeSingleAdminBootstrapAction } from "./single-admin-bootstrap-actions";
import { decideSubscriptionPlanAction, proposeSubscriptionPlanAction } from "./subscription-plans-actions";

const idle = { status: "idle" } as const;
const key = "11111111-1111-4111-8111-111111111111";
const form = (values: Record<string, string>) => { const data = new FormData(); for (const [name, value] of Object.entries(values)) data.set(name, value); return data; };
const proposal = (change: Record<string, string> = {}) => form({ locale: "fr", planCode: "GOLD", currency: "MAD", monthlyPrice: "499,50", annualPrice: "4995", monthlyCreditGrant: "100", coreAllocationBasisPoints: "2500", validFrom: "2027-01-01", reason: "Nouvelle offre annuelle", idempotencyKey: key, ...change });
const decision = (change: Record<string, string> = {}) => form({ locale: "ar", decision: "approve", confirmed: "on", proposalId: key, contentHash: "a".repeat(64), reason: "Relu et conforme", idempotencyKey: key, ...change });

describe("subscription plan and single administrator actions", () => {
  beforeEach(() => {
    for (const mock of [mocks.propose, mocks.decide, mocks.enable, mocks.revoke]) mock.mockReset().mockResolvedValue({ status: "success" });
    mocks.revalidatePath.mockReset();
  });

  it("sends prices in exact cents", async () => {
    expect(await proposeSubscriptionPlanAction(idle, proposal())).toEqual({ status: "success" });
    expect(mocks.propose.mock.calls[0]![0]).toMatchObject({ monthlyPriceMinor: "49950", annualPriceMinor: "499500", coreAllocationBasisPoints: 2500 });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/fr/abonnements");
  });

  it.each([{ monthlyPrice: "-1" }, { annualPrice: "abc" }, { planCode: "FREE" }, { coreAllocationBasisPoints: "10001" }, { reason: "court" }] as Record<string, string>[])("refuses the proposal %o", async (change) => {
    expect(await proposeSubscriptionPlanAction(idle, proposal(change))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(mocks.propose).not.toHaveBeenCalled();
  });

  it("publishes only with the explicit confirmation, on the exact content that was read", async () => {
    expect(await decideSubscriptionPlanAction(idle, decision({ confirmed: "" }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(await decideSubscriptionPlanAction(idle, decision({ contentHash: "abc" }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(mocks.decide).not.toHaveBeenCalled();
    expect(await decideSubscriptionPlanAction(idle, decision())).toEqual({ status: "success" });
    expect(mocks.decide).toHaveBeenCalledWith({ proposalId: key, contentHash: "a".repeat(64), reason: "Relu et conforme", idempotencyKey: key, approve: true });
  });

  it("returns the database reason, such as the author reviewing their own proposal", async () => {
    mocks.decide.mockResolvedValue({ status: "error", reason: "SELF_REVIEW" });
    expect(await decideSubscriptionPlanAction(idle, decision({ decision: "reject" }))).toEqual({ status: "error", reason: "SELF_REVIEW" });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("enables the single administrator exception only when confirmed, for thirty days at most", async () => {
    const values = { locale: "fr", days: "30", confirmed: "on", reason: "Un seul administrateur au lancement", idempotencyKey: key };
    expect(await enableSingleAdminBootstrapAction(idle, form({ ...values, confirmed: "" }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(await enableSingleAdminBootstrapAction(idle, form({ ...values, days: "31" }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(await enableSingleAdminBootstrapAction(idle, form({ ...values, days: "0" }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(mocks.enable).not.toHaveBeenCalled();
    expect(await enableSingleAdminBootstrapAction(idle, form(values))).toEqual({ status: "success" });
    expect(mocks.enable).toHaveBeenCalledWith({ days: 30, reason: values.reason, idempotencyKey: key });
  });

  it("revokes the exception with a written reason", async () => {
    expect(await revokeSingleAdminBootstrapAction(idle, form({ locale: "ar", reason: "non", idempotencyKey: key }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(await revokeSingleAdminBootstrapAction(idle, form({ locale: "ar", reason: "Second administrateur arrivé", idempotencyKey: key }))).toEqual({ status: "success" });
    expect(mocks.revoke).toHaveBeenCalledTimes(1);
  });
});
