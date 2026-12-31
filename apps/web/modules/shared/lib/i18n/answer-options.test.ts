import { describe,expect,it } from "vitest";
import { scoredChoices,toQuestionChoices } from "@/modules/shared/lib/questionnaire-sessions/question-scoring";
import { answerOptionLabel } from "./answer-options";

describe("answer options read as words", () => {
  it("translates a published code and keeps it as the stored answer", () => {
    expect(answerOptionLabel("A_LA_LIVRAISON", "fr")).toBe("Paiement à la livraison");
    expect(toQuestionChoices(["A_LA_LIVRAISON"])).toEqual([{ value: "A_LA_LIVRAISON", labelFr: "Paiement à la livraison", labelAr: "الدفع عند التسليم" }]);
  });
  it("names the regions of Morocco", () => {
    expect(answerOptionLabel("SOUSS_MASSA", "fr")).toBe("Souss-Massa");
  });
  it("leaves a written choice as it is", () => {
    expect(answerOptionLabel("Autre réponse", "ar")).toBe("Autre réponse");
    expect(scoredChoices([{ value: "OPT_1", label_fr: "INFORMEL", label_ar: "x", score: "1" }])[0]?.labelFr).toBe("INFORMEL");
  });
  it("covers every code the catalogue publishes", () => {
    const codes = ["YES", "NO", "PARTIAL", "UNKNOWN", "INEXISTANT", "INFORMEL", "PARTIEL", "FORMALISE", "MESURE_ET_AMELIORE", "ACOMPTE_SOLDE", "PAR_JALONS", "MENSUEL", "A_NEGOCIER", "TRANSFERT_COMPETENCES", "ECHANTILLONNAGE", "RESTITUTION_ET_ATELIER", "TANGER_TETOUAN_AL_HOCEIMA"];
    for (const code of codes) for (const locale of ["fr", "ar"] as const) expect(answerOptionLabel(code, locale)).not.toMatch(/^[A-Z_]+$/u);
  });
});
