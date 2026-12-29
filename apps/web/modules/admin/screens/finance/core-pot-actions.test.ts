import { beforeEach, describe, expect, it, vi } from "vitest";
import { addCorePotExpenseAction, addCorePotReceiptsAction, confirmCorePotPaymentAction, openCorePotAction } from "./core-pot-actions";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((target: string) => { throw new Error(`REDIRECT ${target}`); }),
  open: vi.fn(), ingest: vi.fn(), expense: vi.fn(), confirm: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/modules/admin/data/core-pot/repository", () => ({
  openAdminCorePotBook: mocks.open,
  ingestAdminPlatformCorePotSource: mocks.ingest,
  recordAdminCorePotExpense: mocks.expense,
  confirmAdminCorePotPayment: mocks.confirm,
  closeAdminCorePotPeriod: vi.fn(),
  prepareAdminCorePotPayment: vi.fn(),
  cancelAdminCorePotPayment: vi.fn(),
}));

function form(values: Record<string, string | string[]>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) for (const item of Array.isArray(value) ? value : [value]) data.append(key, item);
  return data;
}

const bookId = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  mocks.redirect.mockClear();
  for (const command of [mocks.open, mocks.ingest, mocks.expense, mocks.confirm]) command.mockReset().mockResolvedValue({ status: "success", value: null });
});

describe("caisse 50/50 actions", () => {
  it("opens nothing without the explicit confirmation", async () => {
    await expect(openCorePotAction(form({ locale: "fr", organizationId: bookId }))).rejects.toThrow("resultat=INVALID_INPUT");
    expect(mocks.open).not.toHaveBeenCalled();
  });

  it("turns a typed amount into exact minor units", async () => {
    await expect(addCorePotExpenseAction(form({ locale: "ar", bookId, amount: "40,5", category: "MARKETING_COST" })))
      .rejects.toThrow("/ar/administration/finance/caisse-partenaires?resultat=EXPENSE_ADDED#resultat");
    expect(mocks.expense).toHaveBeenCalledWith(expect.objectContaining({ amountMinor: "4050" }));
  });

  it("refuses an amount that is not a positive decimal", async () => {
    await expect(addCorePotExpenseAction(form({ locale: "fr", bookId, amount: "-3" }))).rejects.toThrow("resultat=INVALID_AMOUNT");
    expect(mocks.expense).not.toHaveBeenCalled();
  });

  it("adds each ticked receipt under a key derived from it and reports the refused ones", async () => {
    mocks.ingest.mockResolvedValueOnce({ status: "success", value: {} }).mockResolvedValueOnce({ status: "error", reason: "CONFLICT" });
    await expect(addCorePotReceiptsAction(form({ locale: "fr", bookId, receipt: ["SUBSCRIPTION:7:j-1", "ENTRY_FEE:8:j-2"] })))
      .rejects.toThrow("resultat=RECEIPTS_PARTIAL&n=1&echecs=1");
    expect(mocks.ingest).toHaveBeenNthCalledWith(1, expect.objectContaining({ creditRevenueLedgerId: "7", financialJournalId: "j-1", idempotencyKey: `pot-ingest:${bookId}:SUBSCRIPTION:7` }));
    expect(mocks.ingest).toHaveBeenNthCalledWith(2, expect.objectContaining({ franchiseEntryFeeLedgerId: "8", idempotencyKey: `pot-ingest:${bookId}:ENTRY_FEE:8` }));
  });

  it("shows the database refusal when no receipt could be added", async () => {
    mocks.ingest.mockResolvedValue({ status: "error", reason: "MFA_REQUIRED" });
    await expect(addCorePotReceiptsAction(form({ locale: "fr", bookId, receipt: "SUBSCRIPTION:7:j-1" }))).rejects.toThrow("resultat=MFA_REQUIRED");
  });

  it("asks for the receipt fingerprint before confirming a payment", async () => {
    await expect(confirmCorePotPaymentAction(form({ locale: "fr", bookId, proofHash: "" }))).rejects.toThrow("resultat=PROOF_REQUIRED");
    expect(mocks.confirm).not.toHaveBeenCalled();
  });
});
