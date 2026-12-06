import { describe, expect, it } from "vitest";
import { isVisibleReviewField, reviewFieldLabel, reviewFieldValue, reviewQueueIssueKind } from "./questionnaire-review-fields";

describe("questionnaire-review-fields", () => {
  it("masque identifiants, versions de ligne, empreintes et horodatages", () => {
    for (const key of ["id", "code", "row_version", "library_id", "section_ids", "document_hash", "created_at"]) {
      expect(isVisibleReviewField(key)).toBe(false);
    }
    for (const key of ["title_fr", "prompt_ar", "status", "options"]) expect(isVisibleReviewField(key)).toBe(true);
  });

  it("traduit les libellés dans la langue de l’écran", () => {
    expect(reviewFieldLabel("title_ar", "fr")).toBe("Titre (arabe)");
    expect(reviewFieldLabel("title_ar", "ar")).toBe("العنوان (بالعربية)");
    expect(reviewFieldLabel("answer_scale", "fr")).toBe("Answer scale");
  });

  it("n’affiche jamais de JSON brut", () => {
    expect(reviewFieldValue(null, "fr")).toBe("—");
    expect(reviewFieldValue(true, "ar")).toBe("نعم");
    expect(reviewFieldValue([{ label_fr: "Oui", label_ar: "نعم", id: "x" }, { label_fr: "Non" }], "fr")).toBe("Oui · Non");
    const value = reviewFieldValue({ min: 1, max: 5, rule_id: "abc" }, "fr");
    expect(value).toBe("Min : 1 ; Max : 5");
    expect(value).not.toContain("{");
  });

  it("classe les erreurs de file sans parler de « MFA »", () => {
    expect(reviewQueueIssueKind({ code: "P0001", message: "AAL2 required" })).toBe("MFA_REQUIRED");
    expect(reviewQueueIssueKind({ code: "42501" })).toBe("ROLE_MISSING");
    expect(reviewQueueIssueKind({ code: "XX000" })).toBe("UNAVAILABLE");
    expect(reviewQueueIssueKind(null)).toBe("UNAVAILABLE");
  });
});
