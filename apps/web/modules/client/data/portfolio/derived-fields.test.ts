import { describe, expect, it } from "vitest";
import { code } from "./model";
import { defaultChangeReason, deriveBusinessCode, withDerivedPortfolioFields } from "./derived-fields";

describe("portfolio derived fields", () => {
  it("derives a valid, stable business code from the name", () => {
    const value = deriveBusinessCode("site", "Usine de Kénitra", "key-1");
    expect(value).toMatch(/^SITE-USINE-DE-KENITRA-[A-Z0-9]{6}$/u);
    expect(code.safeParse(value).success).toBe(true);
    expect(deriveBusinessCode("site", "Usine de Kénitra", "key-1")).toBe(value);
    expect(deriveBusinessCode("site", "Usine de Kénitra", "key-2")).not.toBe(value);
  });

  it("stays valid for Arabic-only or very long names", () => {
    expect(code.safeParse(deriveBusinessCode("project", "مشروع التوسعة", "k")).success).toBe(true);
    expect(deriveBusinessCode("task", "x".repeat(80), "k").length).toBeLessThanOrEqual(40);
  });

  it("fills only missing fields", () => {
    const filled = withDerivedPortfolioFields({ locale: "ar", nameFr: "Siège", idempotencyKey: "k", siteCode: "" }, { kind: "site", codeField: "siteCode", mode: "create" });
    expect(filled.siteCode).toMatch(/^SITE-SIEGE-/u);
    expect(filled.changeReason).toBe(defaultChangeReason("ar", "create"));
    const kept = withDerivedPortfolioFields({ locale: "fr", projectCode: "PRJ-A", changeReason: "Budget révisé" }, { kind: "project", codeField: "projectCode", mode: "update" });
    expect(kept).toMatchObject({ projectCode: "PRJ-A", changeReason: "Budget révisé" });
  });
});
