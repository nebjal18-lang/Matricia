import { describe, expect, it } from "vitest";
import { ARABIC_INPUT_PATTERN, arabicTextSchema, isArabicTranslation } from "./arabic-text";

describe("isArabicTranslation", () => {
  it("accepts Arabic text, including Latin acronyms around it", () => {
    expect(isArabicTranslation("تشخيص عام", "Diagnostic général")).toBe(true);
    expect(isArabicTranslation("نسخ احتياطي SEO", "Sauvegarde SEO")).toBe(true);
  });

  it("flags French copied into the Arabic field, and empty values", () => {
    expect(isArabicTranslation("Diagnostic général", "Diagnostic général")).toBe(false);
    expect(isArabicTranslation("Plateforme de marque", null)).toBe(false);
    expect(isArabicTranslation("  ", "x")).toBe(false);
    expect(isArabicTranslation(null)).toBe(false);
  });

  it("flags an Arabic text identical to the French one", () => {
    expect(isArabicTranslation(" مرحبا  بكم ", "مرحبا بكم")).toBe(false);
  });

  it("enforces the rule server-side and in the HTML pattern", () => {
    expect(arabicTextSchema(2, 240).safeParse("Plateforme").success).toBe(false);
    expect(arabicTextSchema(2, 240).safeParse("منصة العلامة").success).toBe(true);
    const pattern = new RegExp(`^(?:${ARABIC_INPUT_PATTERN})$`, "v");
    expect(pattern.test("منصة")).toBe(true);
    expect(pattern.test("Plateforme")).toBe(false);
  });
});
