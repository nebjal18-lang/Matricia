import { describe, expect, it } from "vitest";
import { commissionAllocationRow, commissionCaseExplanation, commissionShareModel, COMMISSION_CASES } from "./commission-shares";

const row = (overrides: Record<string, unknown> = {}) => commissionAllocationRow.parse({
  id: "11111111-1111-4111-8111-111111111111",
  case_code: "A",
  price_ex_tax_minor: "1000000",
  commission_minor: "200000",
  fees_minor: "30000",
  net_commission_minor: "170000",
  currency: "MAD",
  paid_at: "2026-12-10T12:00:00Z",
  mission_commission_ledger_entries: [
    { beneficiary_code: "FRANCHISEE", numerator: 1, denominator: 3, amount_minor: "56667" },
    { beneficiary_code: "NEOXA_JALIL", numerator: 1, denominator: 3, amount_minor: 56667 },
    { beneficiary_code: "ASMA_MATRICIA", numerator: 1, denominator: 3, amount_minor: "56666" },
  ],
  ...overrides,
});

describe("franchise commission shares", () => {
  it("shows the frozen franchise fraction and amount from the ledger", () => {
    const model = commissionShareModel([row()], "fr");
    expect(model.lines[0]).toMatchObject({ caseCode: "A", fraction: "1/3", paidOn: "10 déc. 2026" });
    expect(model.lines[0]!.share.replace(/\s/gu, " ")).toMatch(/566,67/u);
    expect(model.totals).toHaveLength(1);
    expect(model.totals[0]!.count).toBe(1);
  });

  it("reports a zero share when the case gives the franchise nothing", () => {
    const model = commissionShareModel([row({ case_code: "D", mission_commission_ledger_entries: [
      { beneficiary_code: "FRANCHISEE", numerator: 0, denominator: 2, amount_minor: "0" },
      { beneficiary_code: "NEOXA_JALIL", numerator: 1, denominator: 2, amount_minor: "85000" },
      { beneficiary_code: "ASMA_MATRICIA", numerator: 1, denominator: 2, amount_minor: "85000" },
    ] })], "ar");
    expect(model.lines[0]!.fraction).toBe("0");
    expect(model.lines[0]!.explanation).toMatch(/[\u0600-\u06FF]/u);
  });

  it("sums shares per currency, newest allocation first", () => {
    const older = row({ id: "22222222-2222-4222-8222-222222222222", paid_at: "2026-11-01T10:00:00Z" });
    const model = commissionShareModel([older, row()], "fr");
    expect(model.lines.map((line) => line.id)).toEqual(["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"]);
    expect(model.totals[0]!.count).toBe(2);
    expect(model.totals[0]!.share.replace(/\s/gu, " ")).toMatch(/1\D?133,34/u);
  });

  it("explains every case in French and Arabic", () => {
    for (const code of COMMISSION_CASES) {
      expect(commissionCaseExplanation(code, "fr").length).toBeGreaterThan(20);
      expect(commissionCaseExplanation(code, "ar")).toMatch(/[\u0600-\u06FF]/u);
    }
  });

  it("rejects an unknown case or a fractional amount", () => {
    expect(commissionAllocationRow.safeParse({ ...row(), case_code: "Z" }).success).toBe(false);
    expect(commissionAllocationRow.safeParse({ ...row(), net_commission_minor: "12.5" }).success).toBe(false);
  });
});
