import { describe, expect, it } from "vitest";
import { evaluateWizard, isWizardKind, WIZARD_KINDS, WIZARDS } from "./wizard-engine";

describe("evaluateWizard", () => {
  it("ends every assistant with a review step and gives each step FR and AR guidance", () => {
    for (const kind of WIZARD_KINDS) {
      const steps = WIZARDS[kind].steps;
      expect(steps.at(-1)?.key).toBe("review");
      for (const step of steps) {
        expect(step.title[0].length).toBeGreaterThan(0);
        expect(step.title[1].length).toBeGreaterThan(0);
        expect(step.help[0].length).toBeGreaterThan(0);
        expect(step.help[1].length).toBeGreaterThan(0);
      }
    }
  });

  it("starts at the first step and blocks submission while fields are missing", () => {
    const evaluation = evaluateWizard("SERVICE", {}, 0, "fr");
    expect(evaluation.current).toBe(0);
    expect(evaluation.reachable).toBe(0);
    expect(evaluation.canSubmit).toBe(false);
    expect(evaluation.steps[0]!.missing).toEqual(["Catégorie"]);
  });

  it("never lets the user jump past an incomplete step", () => {
    const evaluation = evaluateWizard("SERVICE", { subcategoryId: "c1" }, 3, "fr");
    expect(evaluation.reachable).toBe(1);
    expect(evaluation.current).toBe(1);
  });

  it("requires both French and Arabic text with a minimum length", () => {
    const evaluation = evaluateWizard("SERVICE", { subcategoryId: "c1", nameFr: "Audit", nameAr: "", descriptionFr: "court", descriptionAr: "وصف" }, 1, "fr");
    expect(evaluation.steps[1]!.missing).toEqual(["Nom (arabe)", "Description (français)", "Description (arabe)"]);
  });

  it("allows submission only when every step is complete", () => {
    const payload = {
      subcategoryId: "c1",
      nameFr: "Audit social", nameAr: "تدقيق اجتماعي",
      descriptionFr: "Un diagnostic complet de vos obligations sociales.", descriptionAr: "تشخيص كامل لالتزاماتكم الاجتماعية في المقاولة.",
      deliverablesFr: "Rapport et plan d'action",
      deliverablesAr: "تقرير وخطة عمل",
    };
    const evaluation = evaluateWizard("SERVICE", payload, 9, "fr");
    expect(evaluation.current).toBe(3);
    expect(evaluation.blockers).toEqual([]);
    expect(evaluation.canSubmit).toBe(true);
  });

  it("guides a questionnaire through identity, first part and sensitivity", () => {
    const base = { titleFr: "Diagnostic RH", titleAr: "تشخيص الموارد", descriptionFr: "Évaluer vos pratiques RH.", descriptionAr: "تقييم ممارساتكم في الموارد البشرية.", sectionLabelFr: "Situation", sectionLabelAr: "الوضعية" };
    const missingChoice = evaluateWizard("QUESTIONNAIRE", base, 9, "fr");
    expect(missingChoice.current).toBe(2);
    expect(missingChoice.steps[2]!.missing).toEqual(["Sujet sensible"]);
    expect(evaluateWizard("QUESTIONNAIRE", { ...base, sensitive: "peut-être" }, 9, "fr").canSubmit).toBe(false);
    const complete = evaluateWizard("QUESTIONNAIRE", { ...base, sensitive: "no" }, 9, "fr");
    expect(complete.current).toBe(3);
    expect(complete.canSubmit).toBe(true);
  });

  it("validates the invitation e-mail", () => {
    const evaluation = evaluateWizard("INVITE_PROVIDER", { displayName: "Atelier", email: "not-an-email" }, 0, "fr");
    expect(evaluation.steps[0]!.missing).toEqual(["Adresse e-mail valide"]);
  });

  it("speaks Arabic", () => {
    const evaluation = evaluateWizard("INVITE_CLIENT", {}, 0, "ar");
    expect(evaluation.title).toBe("دعوة عميل");
    expect(evaluation.steps[0]!.missing).toEqual(["الاسم", "البريد الإلكتروني"]);
  });

  it("recognizes only known assistant kinds", () => {
    expect(isWizardKind("QUESTIONNAIRE")).toBe(true);
    expect(isWizardKind("DROP_TABLE")).toBe(false);
  });
});
