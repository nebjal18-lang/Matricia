import { describe, expect, it } from "vitest";
import { questionnaireDisplayName } from "./questionnaire-names";

describe("questionnaire titles that are still a code", () => {
  it("reads them as words in both languages", () => {
    for (const locale of ["fr", "ar"] as const) for (const title of ["RFQ COM-BRAND", "RFQ IT-BACKUP", "DIAGNOSTIC COM", "PROVIDER ACC"]) {
      const name = questionnaireDisplayName(title, locale);
      expect(name).toMatch(/ — /u);
      expect(name).not.toMatch(/\b[A-Z]{2,}-[A-Z]|RFQ|PROVIDER/u);
    }
  });

  it("keeps a real title as written", () => {
    expect(questionnaireDisplayName("Satisfaction après campagne", "fr")).toBe("Satisfaction après campagne");
    expect(questionnaireDisplayName("Diagnostic — Assurance et gestion des risques", "fr")).toBe("Diagnostic — Assurance et gestion des risques");
  });
});
