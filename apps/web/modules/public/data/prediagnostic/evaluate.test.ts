import { describe, expect, it } from "vitest";
import { NONE, UNKNOWN, type Answer, type EvaluationResult, type PrediagnosticRules } from "@matricia/prediagnostic-engine";
import rulesSource from "@matricia/prediagnostic-engine/rules/v1.json";
import { evaluatePrediagnosticStep, type PrediagnosticStepInput, type PrediagnosticStepResponse } from "./evaluate";
import { buildPrediagnosticHandoff } from "./handoff";

const rules = rulesSource as unknown as PrediagnosticRules;
const input = (overrides: Partial<PrediagnosticStepInput> = {}): PrediagnosticStepInput => ({
  locale: "fr", rulesVersion: rules.version, domain: "finance", sector: "COMM", size: "PE", answers: [], ...overrides,
});
const ok = (response: PrediagnosticStepResponse) => {
  if (!response.ok) throw new Error(`expected a step, got ${response.code}`);
  return response;
};

/** Plays a path where the listed questions get the given option and any other gets « I do not know ». */
function play(base: PrediagnosticStepInput, picks: Record<string, string>) {
  const answers: Answer[] = [...base.answers];
  for (let guard = 0; guard < 40; guard++) {
    const response = ok(evaluatePrediagnosticStep(rules, { ...base, answers }));
    if (response.evaluation.kind !== "question") return response;
    answers.push({ question: response.evaluation.question.id, option: picks[response.evaluation.question.id] ?? UNKNOWN });
  }
  throw new Error("no end");
}
const resultOf = (evaluation: EvaluationResult) => {
  if (evaluation.kind !== "result") throw new Error(`expected a result, got ${evaluation.kind}`);
  return evaluation;
};

describe("public prediagnostic step", () => {
  it("serves the first adaptive question of the chosen domain with the two fixed answers", () => {
    const { evaluation } = ok(evaluatePrediagnosticStep(rules, input()));
    expect(evaluation).toMatchObject({ kind: "question", asked: 0, question: { id: "ACC-S1" } });
    if (evaluation.kind === "question") expect(evaluation.question.options.map((option) => option.id).slice(-2)).toEqual(["NONE", "UNKNOWN"]);
  });

  it("returns the detected needs with their client-facing names in the visitor's language", () => {
    const fr = play(input(), { "ACC-S1": "b" });
    const result = resultOf(fr.evaluation);
    expect(result.needs.length).toBeGreaterThan(0);
    for (const need of result.needs) {
      expect(fr.services[need.service]).toMatchObject({ code: need.service, library: "ACC" });
      expect(fr.services[need.service]?.name.length).toBeGreaterThan(3);
    }
    const ar = play(input({ locale: "ar" }), { "ACC-S1": "b" });
    const first = resultOf(ar.evaluation).needs[0]!;
    expect(ar.services[first.service]?.name).toMatch(/[؀-ۿ]/u);
    expect(ar.services[first.service]?.name).not.toBe(fr.services[first.service]?.name);
  });

  it("refuses a state built on another rules version, so answers are never read with the wrong questions", () => {
    expect(evaluatePrediagnosticStep(rules, input({ rulesVersion: rules.version + 1 }))).toEqual({ ok: false, code: "RULES_CHANGED" });
  });

  it("reports unavailable rules instead of inventing questions", () => {
    expect(evaluatePrediagnosticStep(null, input())).toEqual({ ok: false, code: "RULES_UNAVAILABLE" });
  });

  it("rejects malformed, unknown or free-text answers", () => {
    expect(evaluatePrediagnosticStep(rules, { ...input(), answers: [{ question: "ACC-S1", option: "Ma comptabilité est en retard" }] })).toEqual({ ok: false, code: "INVALID_STATE" });
    expect(evaluatePrediagnosticStep(rules, { ...input(), answers: [{ question: "ACC-S1", option: "f" }] })).toEqual({ ok: false, code: "INVALID_STATE" });
    expect(evaluatePrediagnosticStep(rules, { ...input(), sector: "MINES" })).toEqual({ ok: false, code: "INVALID_STATE" });
    expect(evaluatePrediagnosticStep(rules, { ...input(), email: "client@example.invalid" })).toEqual({ ok: false, code: "INVALID_STATE" });
    expect(evaluatePrediagnosticStep(rules, { ...input(), answers: Array.from({ length: 41 }, () => ({ question: "ACC-S1", option: "a" })) })).toEqual({ ok: false, code: "INVALID_STATE" });
  });

  it("proposes a domain from the general check-up, then carries the general answers into it", () => {
    const general = input({ domain: "general" });
    const first = ok(evaluatePrediagnosticStep(rules, general)).evaluation;
    if (first.kind !== "question") throw new Error("expected a question");
    const accounting = first.question.id === "G-ACC" ? "a" : NONE;
    const answers: Answer[] = [{ question: first.question.id, option: accounting }];
    let step = ok(evaluatePrediagnosticStep(rules, { ...general, answers })).evaluation;
    for (let guard = 0; step.kind === "question" && guard < 10; guard++) {
      answers.push({ question: step.question.id, option: step.question.id === "G-ACC" ? "a" : NONE });
      step = ok(evaluatePrediagnosticStep(rules, { ...general, answers })).evaluation;
    }
    expect(step).toMatchObject({ kind: "domain_found", domain: "finance" });
    const carried = ok(evaluatePrediagnosticStep(rules, input({ generalAnswers: answers }))).evaluation;
    expect(carried.kind).toBe("question");
    if (carried.kind === "question") expect(carried.asked).toBe(answers.length);
  });
});

describe("prediagnostic handoff to the request", () => {
  it("prefills the request with the detected needs and the library, and names the service only for a clear need", () => {
    const response = play(input(), { "ACC-S1": "b" });
    const result = resultOf(response.evaluation);
    const handoff = buildPrediagnosticHandoff("fr", result, response.services);
    const url = new URL(handoff.href, "https://matricia.invalid");
    expect(url.pathname).toBe("/fr/besoin");
    expect(url.searchParams.get("source")).toBe("diagnostic");
    expect(url.searchParams.get("library")).toBe("ACC");
    expect(url.searchParams.get("q")).toContain(response.services[result.needs[0]!.service]!.name);
    expect(url.searchParams.get("serviceCode")).toBe(result.needs[0]!.level === "NET" ? result.needs[0]!.service : null);
    expect(handoff.need.length).toBeLessThanOrEqual(500);
  });

  it("falls back to a free description when nothing was detected", () => {
    const handoff = buildPrediagnosticHandoff("ar", { kind: "result", domain: "finance", needs: [], related: [], toVerify: [], otherDomains: [], rulesVersion: 1 }, {});
    expect(handoff).toEqual({ href: "/ar/besoin?source=diagnostic", need: "", library: null, serviceCode: null });
  });
});
