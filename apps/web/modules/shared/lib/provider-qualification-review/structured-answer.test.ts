import { describe, expect, it } from "vitest";
import { reviewAnswerText, type QualificationReviewQuestion } from "./model";

const question = (value: unknown) => ({ id: "a9700000-0000-4000-8000-000000000001", labelFr: "Références", labelAr: "المراجع", answerType: "TABLE", options: null, required: true, applicable: true, answered: true, value, answeredAt: null }) satisfies QualificationReviewQuestion;

describe("grouped qualification answers", () => {
  it("reads as labelled lines, never as stored data", () => {
    const text = reviewAnswerText(question([{ DESCRIPTION: "Sauvegarde", VOLUME_REALISE: { kind: "INTEGER", value: "3" }, REFERENCE_CLIENT: "Société A" }]), "fr");
    expect(text).toBe("1.\nDescription : Sauvegarde\nVolume réalisé : 3\nRéférence client : Société A");
  });
});
