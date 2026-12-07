import { describe, expect, it } from "vitest";
import { matriciaPaymentAccounts } from "./payment-accounts";

describe("matriciaPaymentAccounts", () => {
  it("picks the provisioned Matricia commission pair for the currency", () => {
    expect(matriciaPaymentAccounts([
      { id: "a", code: "MATRICIA_COMMISSION_CASH_MAD" },
      { id: "b", code: "MATRICIA_COMMISSION_RECEIVABLE_MAD" },
      { id: "c", code: "OTHER" },
    ])).toEqual({ cash: "a", receivable: "b" });
  });

  it("keeps the explicit choice when the pair is missing or ambiguous", () => {
    expect(matriciaPaymentAccounts([{ id: "a", code: "MATRICIA_COMMISSION_CASH_MAD" }])).toBeNull();
    expect(matriciaPaymentAccounts([
      { id: "a", code: "MATRICIA_COMMISSION_CASH_MAD" }, { id: "d", code: "MATRICIA_COMMISSION_CASH_MAD_2" },
      { id: "b", code: "MATRICIA_COMMISSION_RECEIVABLE_MAD" },
    ])).toBeNull();
  });
});
