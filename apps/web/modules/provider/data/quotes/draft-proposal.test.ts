import { describe, expect, it } from "vitest";
import { proposeQuoteDraft } from "./draft-proposal";

describe("proposeQuoteDraft", () => {
  it("builds an editable starting text from the client request only", () => {
    const draft = proposeQuoteDraft({ description: "Audit énergétique du siège social de 1 200 m² avec recommandations chiffrées.", regionLabel: "Casablanca-Settat", locale: "fr" });
    expect(draft?.solution).toContain("« Audit énergétique du siège social de 1 200 m² avec recommandations chiffrées. »");
    expect(draft?.solution).toContain("en Casablanca-Settat");
    expect(draft?.deliverables.split("\n")).toHaveLength(3);
  });

  it("never invents a price, a delay or a commitment", () => {
    const draft = proposeQuoteDraft({ description: "Maintenance du parc informatique de 40 postes.", regionLabel: null, locale: "fr" })!;
    const text = `${draft.solution}\n${draft.deliverables}`;
    expect(text).not.toMatch(/\d+\s?(MAD|DH|dirhams?|€|jours?|semaines?)/i);
    expect(text).not.toContain(" en null");
  });

  it("shortens long requests and writes Arabic", () => {
    const draft = proposeQuoteDraft({ description: "صيانة ".repeat(120), regionLabel: "الرباط سلا القنيطرة", locale: "ar" })!;
    expect(draft.solution).toContain("…");
    expect(draft.solution).toContain("في جهة الرباط سلا القنيطرة");
    expect(draft.deliverables).toContain("تقرير نهاية التدخل");
  });

  it("proposes nothing for an empty request", () => {
    expect(proposeQuoteDraft({ description: "  ", regionLabel: null, locale: "fr" })).toBeNull();
  });
});
