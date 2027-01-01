import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), single: vi.fn(), eq: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => { const query = { select: () => query, eq: (...args: unknown[]) => { mocks.eq(...args); return query; }, maybeSingle: mocks.single }; return { rpc: mocks.rpc, from: () => query }; } }));
import { activateReplacement, proposeReplacement } from "./replacement-actions";

const id = (digit: number) => `${String(digit).repeat(8)}-1111-4111-8111-111111111111`;
const form = (values: Record<string, string>) => { const data = new FormData(); for (const [key, value] of Object.entries({ locale: "fr", caseId: id(1), reassignmentId: id(2), rowVersion: "1", idempotencyKey: id(3), ...values })) data.set(key, value); return data; };
beforeEach(() => { mocks.rpc.mockReset().mockResolvedValue({ data: { outcome: "REASSIGNMENT_APPROVED" }, error: null }); mocks.single.mockReset(); mocks.eq.mockReset(); });

describe("replacement commands", () => {
  it("sends the typed amount in minor units for an agreed rate", async () => {
    expect(await proposeReplacement({ status: "idle" }, form({ providerId: id(4), price: "FRAMEWORK_RATE", cost: "1 250,50" }))).toEqual({ status: "success", outcome: "APPROVED" });
    expect(mocks.rpc).toHaveBeenCalledWith("propose_mission_reassignment", expect.objectContaining({ p_pricing_mode: "FRAMEWORK_RATE", p_quote_version_id: null, p_proposed_cost_minor: "125050" }));
  });
  it("takes the price from the quote itself, never from the browser", async () => {
    mocks.single.mockResolvedValue({ data: { total_minor: 150000 }, error: null }); mocks.rpc.mockResolvedValue({ data: { outcome: "CLIENT_APPROVAL_REQUIRED" }, error: null });
    expect(await proposeReplacement({ status: "idle" }, form({ providerId: id(4), price: id(5), cost: "1" }))).toEqual({ status: "success", outcome: "CLIENT" });
    expect(mocks.eq).toHaveBeenCalledWith("provider_organization_id", id(4));
    expect(mocks.rpc).toHaveBeenCalledWith("propose_mission_reassignment", expect.objectContaining({ p_pricing_mode: "NEW_QUOTE", p_quote_version_id: id(5), p_proposed_cost_minor: "150000" }));
  });
  it("refuses a missing amount, an unknown quote and an unknown mission before any command", async () => {
    mocks.single.mockResolvedValue({ data: null, error: null });
    expect(await proposeReplacement({ status: "idle" }, form({ providerId: id(4), price: "FRAMEWORK_RATE" }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(await proposeReplacement({ status: "idle" }, form({ providerId: id(4), price: id(5) }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(await activateReplacement({ status: "idle" }, form({ missionId: id(6) }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("links the contract of the chosen mission and names a refusal", async () => {
    mocks.single.mockResolvedValue({ data: { contract_id: id(7) }, error: null }); mocks.rpc.mockResolvedValue({ data: null, error: { code: "PT409" } });
    expect(await activateReplacement({ status: "idle" }, form({ missionId: id(6) }))).toEqual({ status: "error", reason: "CONFLICT" });
    expect(mocks.rpc).toHaveBeenCalledWith("activate_mission_reassignment", expect.objectContaining({ p_replacement_contract_id: id(7), p_replacement_mission_id: id(6) }));
  });
});
