import { describe, expect, it } from "vitest";
import { buildQuestionnaireCommand, questionnaireCodeFromTitle } from "./questionnaire-command";

const complete = {
  titleFr: "Diagnostic RH — Équipe", titleAr: "تشخيص الموارد البشرية",
  descriptionFr: "Évaluez vos obligations sociales.", descriptionAr: "قيِّموا التزاماتكم الاجتماعية.",
  sectionLabelFr: "Situation actuelle", sectionLabelAr: "الوضعية الحالية",
  sensitive: "yes",
};
const context = {
  locale: "fr" as const,
  libraryId: "11111111-1111-4111-8111-111111111111",
  catalogReleaseId: "22222222-2222-4222-8222-222222222222",
  idempotencyKey: "33333333-3333-4333-8333-333333333333",
  correlationId: "44444444-4444-4444-8444-444444444444",
  codeSuffix: "a1b2c3d4",
};

describe("questionnaireCodeFromTitle", () => {
  it("derives a valid catalogue code from any title", () => {
    expect(questionnaireCodeFromTitle("Diagnostic RH — Équipe", "a1b2c3d4")).toBe("Q_DIAGNOSTIC_RH_EQUIPE_A1B2C3D4");
    expect(questionnaireCodeFromTitle("تشخيص", "zz")).toBe("Q_QUESTIONNAIRE_ZZ");
    expect(questionnaireCodeFromTitle("x".repeat(200), "1")).toMatch(/^[A-Z][A-Z0-9_-]{1,79}$/u);
  });
});

describe("buildQuestionnaireCommand", () => {
  it("maps a completed assistant to the governed command, hiding technical fields", () => {
    const result = buildQuestionnaireCommand(complete, context);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.fields).toMatchObject({
      confirmed: "yes", audience: "CLIENT", sensitive: "yes", sectionKey: "S1",
      engineVersion: "1.0.0", policyVersion: "P06-1", code: "Q_DIAGNOSTIC_RH_EQUIPE_A1B2C3D4",
      titleAr: "تشخيص الموارد البشرية", sectionLabelFr: "Situation actuelle",
    });
  });

  it("refuses an incomplete assistant, re-checked on the server", () => {
    expect(buildQuestionnaireCommand({ ...complete, titleAr: "" }, context)).toEqual({ status: "blocked", reason: "INCOMPLETE" });
    expect(buildQuestionnaireCommand({ ...complete, sensitive: "maybe" }, context)).toEqual({ status: "blocked", reason: "INCOMPLETE" });
  });

  it("explains when the library has no published release yet", () => {
    expect(buildQuestionnaireCommand(complete, { ...context, catalogReleaseId: null })).toEqual({ status: "blocked", reason: "NO_RELEASE" });
  });
});
