import { describe, expect, it } from "vitest";
import { franchiseQualityMeta, franchiseSeverityLabel } from "./severity-label";

describe("franchise severity labels", () => {
  it("translates known severities", () => {
    expect(franchiseSeverityLabel("HIGH", "fr")).toBe("Élevée");
    expect(franchiseSeverityLabel("critical", "ar")).toBe("حرجة");
  });

  it("never shows an unknown technical code", () => {
    expect(franchiseSeverityLabel("SEV_X9", "fr")).toBe("Non précisée");
    expect(franchiseSeverityLabel(null, "ar")).toBe("غير محددة");
  });

  it("builds a readable quality line without codes", () => {
    expect(franchiseQualityMeta({ severity: "HIGH", blocking: true }, "fr")).toBe("Gravité : Élevée · Bloquante");
    expect(franchiseQualityMeta({ severity: "LOW" }, "ar")).toBe("الخطورة : منخفضة");
  });
});
