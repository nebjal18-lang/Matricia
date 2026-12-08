import { describe, expect, it } from "vitest";
import { catalogueServices, rulesV1 } from "./fixtures";
import { validatePrediagnosticRules } from "./validate";
import type { PrediagnosticRules } from "./types";

const clone = (): PrediagnosticRules => structuredClone(rulesV1);

describe("prediagnostic rules validation", () => {
  it("accepts rules v1 against the 200 catalogue services", () => {
    const catalogue = catalogueServices();
    expect([...catalogue.values()].flat()).toHaveLength(200);
    expect(validatePrediagnosticRules(rulesV1, catalogue)).toEqual([]);
  });

  it("counts 113 bilingual questions", () => {
    const questions = [...rulesV1.domains.flatMap((domain) => domain.questions), ...rulesV1.general.questions];
    expect(questions).toHaveLength(113);
    expect(questions.every((question) => question.ar.trim() && question.options.every((option) => option.ar.trim()))).toBe(true);
  });

  it("rejects an unknown service, a missing Arabic label and an undesignated service", () => {
    const rules = clone() as unknown as { domains: { questions: { ar: string; options: { effects: { service: string; delta: number }[] }[] }[] }[] };
    const finance = rules.domains[0]!;
    finance.questions[0]!.options[0]!.effects.push({ service: "ACC-UNKNOWN", delta: 1 });
    finance.questions[1]!.ar = " ";
    for (const question of finance.questions) for (const option of question.options) {
      option.effects = option.effects.filter((effect) => !(effect.service === "ACC-TAX-AUDIT" && effect.delta === 3));
    }
    const issues = validatePrediagnosticRules(rules as unknown as PrediagnosticRules, catalogueServices());
    expect(issues).toContain("ACC-S1.a: unknown service ACC-UNKNOWN");
    expect(issues.some((issue) => issue.endsWith("label missing"))).toBe(true);
    expect(issues).toContain("finance: ACC-TAX-AUDIT is never designated by a +3 situation");
  });

  it("rejects a weight outside the scale and inconsistent limits", () => {
    const rules = clone() as unknown as { thresholds: { minQuestions: number; maxQuestions: number }; domains: { questions: { options: { effects: { delta: number }[] }[] }[] }[] };
    rules.domains[0]!.questions[0]!.options[1]!.effects[0]!.delta = 5;
    rules.thresholds.minQuestions = 20;
    const issues = validatePrediagnosticRules(rules as unknown as PrediagnosticRules, catalogueServices());
    expect(issues).toContain("ACC-S1.b: weight 5 not allowed");
    expect(issues).toContain("question limits invalid");
  });
});
