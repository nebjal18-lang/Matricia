import { beforeEach,describe,expect,it,vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), rpc: vi.fn() }));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ auth: { getUser: mocks.getUser }, from: mocks.from, rpc: mocks.rpc }) }));
vi.mock("server-only", () => ({}));

import { loadAllocationCandidates,loadCommissionReceivables,loadMissionPayments,loadProviderPayments } from "./direct-payment-data";

const table = (result: { data: unknown; error: unknown }) => {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "eq", "in", "order", "limit"]) chain[method] = () => chain;
  chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return chain;
};
const record = { id: "p1", mission_id: "m1", client_organization_id: "c1", provider_organization_id: "s1", contractual_amount_minor: 120000, declared_paid_minor: "60000", currency: "MAD", paid_at: "2026-12-20T12:00:00+00:00", payment_method: "BANK_TRANSFER", provider_reference: "VIR-1", confirmation_status: "DECLARED", recorded_by: "user-client" };

function tables(payments: { data: unknown; error: unknown }, decisions: unknown[] = []) {
  mocks.from.mockImplementation((name: string) => {
    if (name === "direct_client_provider_payments") return table(payments);
    if (name === "direct_payment_decisions_v1") return table({ data: decisions, error: null });
    return table({ data: [{ id: "c1", display_name: "Client Atlas" }, { id: "s1", display_name: "Atelier" }], error: null });
  });
}

describe("direct payment reading", () => {
  beforeEach(() => {
    mocks.getUser.mockReset().mockResolvedValue({ data: { user: { id: "user-client" } } });
    mocks.from.mockReset();
    mocks.rpc.mockReset();
  });

  it("keeps amounts as exact text and marks the reader's own declaration", async () => {
    tables({ data: [record], error: null });
    expect(await loadMissionPayments("m1")).toEqual([expect.objectContaining({ contractualMinor: "120000", paidMinor: "60000", clientName: "Client Atlas", providerName: "Atelier", decision: "DECLARED", recordedByCurrentUser: true })]);
  });

  it("shows the recorded decision over the declared state", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    tables({ data: [record], error: null }, [{ payment_id: "p1", decision: "DISPUTED", reason: "Montant non reçu" }]);
    expect(await loadProviderPayments("s1")).toEqual([expect.objectContaining({ decision: "DISPUTED", decisionReason: "Montant non reçu", recordedByCurrentUser: false })]);
  });

  it("shows nothing when the rows cannot be read", async () => {
    tables({ data: null, error: { code: "42501" } });
    expect(await loadMissionPayments("m1")).toEqual([]);
    expect(await loadProviderPayments("s1")).toEqual([]);
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "42501" } });
    expect(await loadAllocationCandidates()).toEqual([]);
  });

  it("proposes the price without VAT given by the database, not the amount paid", async () => {
    mocks.rpc.mockResolvedValue({ data: [{ payment_id: "p1", mission_id: "m1", client_name: "Client", provider_name: "Atelier", contractual_amount_minor: "120000", declared_paid_minor: "120000", currency: "MAD", paid_at: record.paid_at, payment_method: "CASH", provider_reference: "R", suggested_franchise_id: null, suggested_franchise_name: null, suggested_price_ex_tax_minor: "100000", mission_library_code: "IT" }], error: null });
    const [candidate] = await loadAllocationCandidates();
    expect(candidate).toMatchObject({ paidMinor: "120000", suggestedPriceMinor: "100000", itMission: true });
  });

  it("distinguishes an empty list of commissions to receive from a failed reading", async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    expect(await loadCommissionReceivables()).toEqual([]);
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "42501" } });
    expect(await loadCommissionReceivables()).toBeNull();
  });
});
