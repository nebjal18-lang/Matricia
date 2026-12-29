import { beforeEach, describe, expect, it, vi } from "vitest";
import { directPaymentIdle } from "./direct-payment";
import { allocateCommissionAction, recordCommissionReceiptAction } from "./direct-payment-actions";

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ rpc: mocks.rpc }) }));

const id = "11111111-1111-4111-8111-111111111111";
const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const receipt = { locale: "fr", allocationId: id, idempotencyKey: "receipt-key-1", receivedOn: "2026-12-24", method: "BANK_TRANSFER", reference: "VIR-1", amount: "2000,50" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({ data: {}, error: null });
});

describe("commission receipt", () => {
  it("sends the exact amount in minor units to the database command", async () => {
    await expect(recordCommissionReceiptAction(directPaymentIdle, form(receipt))).resolves.toEqual({ status: "success", code: "MISSION_COMMISSION_RECEIPT_RECORDED" });
    expect(mocks.rpc).toHaveBeenCalledWith("record_mission_commission_receipt_v1", expect.objectContaining({
      p_allocation_id: id, p_amount_minor: "200050", p_received_on: "2026-12-24", p_payment_method: "BANK_TRANSFER", p_reference: "VIR-1", p_idempotency_key: "receipt-key-1",
    }));
  });
  it("refuses an incomplete form without calling the database", async () => {
    for (const change of [{ amount: "0" }, { amount: "12.345" }, { reference: "a" }, { receivedOn: "" }, { method: "BARTER" }])
      await expect(recordCommissionReceiptAction(directPaymentIdle, form({ ...receipt, ...change }))).resolves.toEqual({ status: "error", code: "VALIDATION" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("keeps only known codes from a database refusal", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "MISSION_COMMISSION_RECEIPT_ABOVE_DUE" } });
    await expect(recordCommissionReceiptAction(directPaymentIdle, form(receipt))).resolves.toEqual({ status: "error", code: "MISSION_COMMISSION_RECEIPT_ABOVE_DUE" });
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "relation secret_table does not exist" } });
    await expect(recordCommissionReceiptAction(directPaymentIdle, form(receipt))).resolves.toEqual({ status: "error", code: "ERROR" });
  });
});

describe("commission allocation", () => {
  it("says that a price with VAT is refused", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "MISSION_COMMISSION_PRICE_ABOVE_CONTRACT" } });
    await expect(allocateCommissionAction(directPaymentIdle, form({ locale: "fr", paymentId: id, idempotencyKey: "alloc-key-1", price: "12000", fees: "" })))
      .resolves.toEqual({ status: "error", code: "MISSION_COMMISSION_PRICE_ABOVE_CONTRACT" });
  });
});
