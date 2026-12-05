import { describe, expect, it } from "vitest";
import { summarizeMatriciaBalance } from "./matricia-balance";

describe("summarizeMatriciaBalance", () => {
  it("returns nothing due and no plan without open invoice", () => {
    expect(summarizeMatriciaBalance([], "2026-12-04")).toEqual({ due: [], nextDueOn: null, overdue: false, planEligible: false });
    expect(summarizeMatriciaBalance([{ currency: "MAD", outstandingMinor: "0", dueOn: "2026-12-01", paymentStatus: "PAID" }], "2026-12-04").planEligible).toBe(false);
  });

  it("sums exact minor units per currency beyond float precision", () => {
    const result = summarizeMatriciaBalance([
      { currency: "MAD", outstandingMinor: "9007199254740993", dueOn: "2026-12-20", paymentStatus: "UNPAID" },
      { currency: "MAD", outstandingMinor: "7", dueOn: "2026-12-10", paymentStatus: "PARTIALLY_PAID" },
      { currency: "EUR", outstandingMinor: "100", dueOn: "2026-12-30", paymentStatus: "UNPAID" },
    ], "2026-12-04");
    expect(result.due).toEqual([{ currency: "EUR", amountMinor: "100" }, { currency: "MAD", amountMinor: "9007199254741000" }]);
    expect(result.nextDueOn).toBe("2026-12-10");
    expect(result.overdue).toBe(false);
    expect(result.planEligible).toBe(true);
  });

  it("flags an overdue balance and ignores malformed amounts", () => {
    const result = summarizeMatriciaBalance([
      { currency: "MAD", outstandingMinor: "12,5", dueOn: "2026-11-01", paymentStatus: "UNPAID" },
      { currency: "MAD", outstandingMinor: "500", dueOn: "2026-11-30", paymentStatus: "UNPAID" },
    ], "2026-12-04");
    expect(result.due).toEqual([{ currency: "MAD", amountMinor: "500" }]);
    expect(result.overdue).toBe(true);
  });
});
