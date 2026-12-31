import { describe,expect,it } from "vitest";
import { commissionAccountId,commissionAccountLabel } from "./commission-accounts";

describe("commission accounts", () => {
  it("names the accounts in both languages and keeps an unknown code readable as it is", () => {
    expect(commissionAccountLabel("MATRICIA_COMMISSION_CASH_MAD", "fr")).toBe("Commissions encaissées");
    expect(commissionAccountLabel("MATRICIA_COMMISSION_TAX_MAD", "ar")).toBe("الضريبة على العمولات");
    expect(commissionAccountLabel("CLIENTS_2026", "fr")).toBe("CLIENTS_2026");
  });
  it("finds an account by its kind and currency only", () => {
    const accounts = [{ id: "a", code: "MATRICIA_COMMISSION_CASH_EUR", currency: "EUR" }, { id: "b", code: "MATRICIA_COMMISSION_CASH_MAD", currency: "MAD" }];
    expect(commissionAccountId(accounts, "CASH", "MAD")).toBe("b");
    expect(commissionAccountId(accounts, "REVENUE", "MAD")).toBeUndefined();
  });
});
