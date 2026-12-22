import { describe, expect, it } from "vitest";
import { coveragePercent, libraryTranslationCoverage } from "./translation-coverage";

const row = (id: string, nameFr: string | null, nameAr: string | null) => ({ id, title: nameFr ?? id, href: `/fr/franchise/services/${id}`, nameFr, nameAr });

describe("libraryTranslationCoverage", () => {
  it("counts French copied into Arabic as a missing translation", () => {
    const coverage = libraryTranslationCoverage({
      services: [row("s1", "Plateforme de marque", "Plateforme de marque"), row("s2", "Sauvegarde", "نسخ احتياطي")] as never,
      questionnaires: [row("q1", "Diagnostic général", "Diagnostic général")] as never,
      questions: [{ id: "k1", key: "K1", status: "DRAFT", label: "Q", help: "", labelFr: "Avez-vous un site ?", labelAr: "هل لديكم موقع؟" }] as never,
    });
    expect(coverage).toMatchObject({ total: 4, french: 4, arabic: 2, complete: false, arabicGapCount: 2 });
    expect(coverage.arabicGaps.map((gap) => gap.id)).toEqual(["s1", "q1"]);
  });

  it("is complete only when every label exists in both languages, and never on an empty library", () => {
    expect(libraryTranslationCoverage({ services: [row("s2", "Sauvegarde", "نسخ احتياطي")] as never, questionnaires: [], questions: [] }).complete).toBe(true);
    expect(libraryTranslationCoverage({ services: [], questionnaires: [], questions: [] })).toMatchObject({ total: 0, complete: false });
    expect(coveragePercent(0, 0)).toBe(0);
    expect(coveragePercent(1, 3)).toBe(33);
  });
});
