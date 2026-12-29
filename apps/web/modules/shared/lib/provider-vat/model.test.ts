import { describe, expect, it } from "vitest";
import { providerVatMessages } from "./messages";
import { dirhamsToMinor, providerVatPeriodsSchema, vatStatusRefusal, vatStatusRefusals } from "./model";

describe("provider VAT status", () => {
  it("converts typed dirhams to centimes without floating point", () => {
    expect(dirhamsToMinor("500000")).toBe("50000000");
    expect(dirhamsToMinor("500 000,01")).toBe("50000001");
    expect(dirhamsToMinor("0.5")).toBe("50");
    for (const value of ["", "-1", "1.234", "1,2,3", "abc"]) expect(dirhamsToMinor(value)).toBeNull();
  });

  it("reads the validated periods served with the quote policies", () => {
    const vat = providerVatPeriodsSchema.parse({ exemption_category_code: "PROVIDER_SMALL_BUSINESS_EXEMPTION", periods: [{ starts_on: "2026-01-01", ends_on: null, regime: "EXEMPT" }] });
    expect(vat).toEqual({ exemptionCategory: "PROVIDER_SMALL_BUSINESS_EXEMPTION", periods: [{ startsOn: "2026-01-01", endsOn: null, regime: "EXEMPT" }] });
    expect(providerVatPeriodsSchema.safeParse({ exemption_category_code: "X", periods: [{ starts_on: "2026-01-01", ends_on: null, regime: "UNKNOWN" }] }).success).toBe(false);
  });

  it("has a French and an Arabic message for every refusal", () => {
    for (const locale of ["fr", "ar"] as const) {
      for (const code of vatStatusRefusals) expect(providerVatMessages(locale).errors[code].length).toBeGreaterThan(5);
    }
    expect(vatStatusRefusal({ message: "VAT_STATUS_BACKDATED" })).toEqual({ status: "error", reason: "VAT_STATUS_BACKDATED" });
    expect(vatStatusRefusal({ message: "relation does not exist" })).toEqual({ status: "error", reason: "FAILED" });
  });
});
