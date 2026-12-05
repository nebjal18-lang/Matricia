import { describe, expect, it, vi } from "vitest";
import { subscriptionPlanFailure } from "@/modules/admin/data/subscription-plans/repository";
import { basisPointsLabel, planLabel, subscriptionPlanCodes, subscriptionPlanCopy, subscriptionPlanSamples } from "./subscription-plans-model";

vi.mock("server-only", () => ({}));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn() }));

describe("subscription plan administration model", () => {
  it("keeps every sample amount as exact integer minor units", () => {
    for (const code of subscriptionPlanCodes) {
      const sample = subscriptionPlanSamples[code];
      expect(sample.monthlyPriceMinor).toMatch(/^[0-9]+$/u);
      expect(sample.annualPriceMinor).toMatch(/^[0-9]+$/u);
      expect(BigInt(sample.annualPriceMinor) <= BigInt(sample.monthlyPriceMinor) * 12n).toBe(true);
      expect(sample.coreAllocationBasisPoints).toBeGreaterThanOrEqual(0);
      expect(sample.coreAllocationBasisPoints).toBeLessThanOrEqual(10000);
    }
  });
  it("labels shares without floating point", () => {
    expect(basisPointsLabel(8000, "fr")).toBe("80 %");
    expect(basisPointsLabel(8050, "fr")).toBe("80,50 %");
    expect(basisPointsLabel(5, "ar")).toBe("0٫05 %");
  });
  it("translates every plan and failure in both locales", () => {
    for (const locale of ["fr", "ar"] as const) {
      const copy = subscriptionPlanCopy(locale);
      for (const code of subscriptionPlanCodes) expect(planLabel(code, locale)).not.toBe("");
      for (const message of Object.values(copy.errors)) expect(message.length).toBeGreaterThan(10);
    }
  });
  it("maps database refusals to explicit reasons", () => {
    expect(subscriptionPlanFailure({ code: "42501", message: "SUBSCRIPTION_PLAN_INDEPENDENT_REVIEW_REQUIRED" })).toBe("SELF_REVIEW");
    expect(subscriptionPlanFailure({ code: "42501", message: "SUBSCRIPTION_PLAN_GOVERNANCE_DENIED" })).toBe("FORBIDDEN");
    expect(subscriptionPlanFailure({ code: "55000", message: "SUBSCRIPTION_PLAN_VERSION_IN_USE" })).toBe("IN_USE");
    expect(subscriptionPlanFailure({ code: "55000", message: "SUBSCRIPTION_PLAN_NOT_YET_EFFECTIVE" })).toBe("NOT_YET_EFFECTIVE");
    expect(subscriptionPlanFailure({ code: "PT409" })).toBe("STALE");
    expect(subscriptionPlanFailure({ code: "22023" })).toBe("VALIDATION");
    expect(subscriptionPlanFailure(null)).toBe("UNAVAILABLE");
  });
});
