import { describe, expect, it } from "vitest";
import { rulesV1 } from "./fixtures";
import { bandOf, defaultScoring, scoreDimension, scoreMaturity, scorePrediagnostic } from "./score";
import { NONE, UNKNOWN, type Answer, type PrediagnosticRules } from "./types";

const a = (question: string, option: string): Answer => ({ question, option });

describe("maturity score", () => {
  it("gives 100 when no situation is declared", () => {
    const result = scoreDimension(rulesV1, "finance", [a("ACC-S1", NONE), a("ACC-R1", NONE), a("ACC-C1", NONE)]);
    expect(result.score).toBe(100);
    expect(result.band).toBe("GOOD");
    expect(result.reliability).toBe(100);
    expect(result.status).toBe("SCORED");
  });

  it("costs 25 points per weight of the heaviest effect of the situation", () => {
    // ACC-S1.b weighs +3 on its main service: 100 - 3 * 25 = 25.
    const result = scoreDimension(rulesV1, "finance", [a("ACC-S1", "b")]);
    expect(result.score).toBe(25);
    expect(result.band).toBe("CRITICAL");
    expect(result.findings).toEqual([{ question: "ACC-S1", option: "b", points: 25, urgent: false }]);
  });

  it("treats a situation that is not a problem as healthy", () => {
    // ACC-S1.a only carries negative effects.
    expect(scoreDimension(rulesV1, "finance", [a("ACC-S1", "a")]).score).toBe(100);
  });

  it("leaves 'I don't know' out of the score and lowers the reliability instead", () => {
    const result = scoreDimension(rulesV1, "finance", [a("ACC-S1", NONE), a("ACC-R1", UNKNOWN)]);
    expect(result.score).toBe(100);
    expect(result.reliability).toBe(50);
    expect(result.unknown).toBe(1);
    expect(result.status).toBe("SCORED");
  });

  it("shows no score under the minimum reliability", () => {
    const result = scoreDimension(rulesV1, "finance", [a("ACC-S1", NONE), a("ACC-R1", UNKNOWN), a("ACC-C1", UNKNOWN)]);
    expect(result.reliability).toBeLessThan(defaultScoring.minReliability);
    expect(result.score).toBeNull();
    expect(result.band).toBeNull();
    expect(result.status).toBe("TO_CONFIRM");
  });

  it("caps a dimension that holds an urgent situation, whatever the other answers are", () => {
    // ACC-S1.e is urgent (25 points); the other answers are healthy, so the mean would be 75.
    const result = scoreDimension(rulesV1, "finance", [a("ACC-S1", "e"), a("ACC-R1", NONE), a("ACC-C1", NONE), a("ACC-C1", NONE)]);
    expect(result.score).toBe(defaultScoring.urgentCap);
    expect(result.capped).toBe(true);
    expect(result.band).toBe("IMPORTANT");
  });

  it("ignores answers to questions that are not scored, as the questions of a franchise are", () => {
    const territory = {
      ...rulesV1,
      domains: rulesV1.domains.map((domain) => domain.id === "finance"
        ? { ...domain, questions: [...domain.questions, { id: "FABCDE-S1", kind: "S", fr: "Question du territoire", ar: "سؤال المنطقة", scored: false, options: [{ id: "a", fr: "Oui", ar: "نعم", effects: [{ service: "ACC_VAT_REVIEW", delta: 2 }], exclude: [], urgent: true, closesCategory: false }] }] }
        : domain),
    } as unknown as PrediagnosticRules;
    const result = scoreDimension(territory, "finance", [a("FABCDE-S1", "a"), a("ACC-S1", NONE)]);
    expect(result.score).toBe(100);
    expect(result.answered).toBe(1);
    expect(result.capped).toBe(false);
  });

  it("weighs a question from 1 to 3", () => {
    const heavy = {
      ...rulesV1,
      domains: rulesV1.domains.map((domain) => domain.id === "finance"
        ? { ...domain, questions: domain.questions.map((question) => question.id === "ACC-S1" ? { ...question, weight: 3 } : question) }
        : domain),
    } as unknown as PrediagnosticRules;
    // ACC-S1.b = 25 points with weight 3, ACC-R1 none = 100 points with weight 1: (75 + 100) / 4 = 43.75 -> 43.8
    expect(scoreDimension(heavy, "finance", [a("ACC-S1", "b"), a("ACC-R1", NONE)]).score).toBe(43.8);
    expect(scoreDimension(rulesV1, "finance", [a("ACC-S1", "b"), a("ACC-R1", NONE)]).score).toBe(62.5);
  });

  it("reads the thresholds from the rules version instead of the code", () => {
    const strict = { ...rulesV1, scoring: { bands: { good: 95, attention: 90, important: 80 }, urgentCap: 40 } } as unknown as PrediagnosticRules;
    expect(scoreDimension(strict, "finance", [a("ACC-S1", "e"), a("ACC-R1", NONE), a("ACC-C1", NONE), a("ACC-C1", NONE)]).score).toBe(40);
    expect(bandOf(92, { ...defaultScoring, bands: { good: 95, attention: 90, important: 80 } })).toBe("ATTENTION");
  });

  it("averages the dimensions that were evaluated and skips the others", () => {
    const result = scoreMaturity(rulesV1, { finance: [a("ACC-S1", NONE)], digital: [] });
    expect(result.dimensions.map((dimension) => dimension.domain)).toEqual(["finance"]);
    expect(result.overall).toBe(100);
    expect(result.overallBand).toBe("GOOD");
    expect(result.rulesVersion).toBe(rulesV1.version);
  });

  it("gives no overall score when no dimension can be shown", () => {
    const result = scoreMaturity(rulesV1, { finance: [a("ACC-S1", UNKNOWN)] });
    expect(result.overall).toBeNull();
    expect(result.overallBand).toBeNull();
  });

  it("gives the same score for the same answers", () => {
    const answers = { finance: [a("ACC-S1", "c"), a("ACC-R1", "a")] };
    expect(scoreMaturity(rulesV1, answers)).toEqual(scoreMaturity(rulesV1, answers));
  });
});

describe("score of a whole prediagnostic", () => {
  const base = { sector: "SERV", size: "TPE" } as const;

  it("counts each general check-up answer for the dimension it is about", () => {
    const result = scorePrediagnostic(rulesV1, { ...base, domain: "general", answers: [a("G-ACC", NONE), a("G-IT", UNKNOWN)] });
    expect(result.dimensions.map((entry) => [entry.domain, entry.score, entry.status])).toEqual([["finance", 100, "SCORED"], ["digital", null, "TO_CONFIRM"]]);
    expect(result.overall).toBe(100);
  });

  it("keeps the general answers when the visitor then explores a domain", () => {
    const result = scorePrediagnostic(rulesV1, { ...base, domain: "finance", generalAnswers: [a("G-CLI", NONE)], answers: [a("ACC-S1", "b")] });
    expect(result.dimensions.map((entry) => [entry.domain, entry.score])).toEqual([["finance", 25], ["customers", 100]]);
    expect(result.overall).toBe(62.5);
  });

  it("does not count a routing question as a healthy answer", () => {
    const routing = scoreDimension(rulesV1, "operations", [a("OPS-A1", "a")]);
    expect(routing).toMatchObject({ score: null, answered: 0, status: "TO_CONFIRM" });
  });
});
