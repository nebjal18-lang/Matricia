import { describe, expect, it } from "vitest";
import { evaluatePrediagnostic, explainPrediagnostic, PrediagnosticInputError } from "./engine";
import { rulesV1 } from "./fixtures";
import { NONE, UNKNOWN, domainIds, type Answer, type EvaluationResult, type PrediagnosticRules, type PrediagnosticState, type RuleOption, type RuleQuestion } from "./types";

const base = (domain: PrediagnosticState["domain"], answers: Answer[] = [], sector = "COMM", size = "PE"): PrediagnosticState => ({ domain, sector, size, answers });
const evaluate = (state: PrediagnosticState) => evaluatePrediagnostic(rulesV1, state);
const a = (question: string, option: string): Answer => ({ question, option });

/** Plays a whole path: `picks` answers known questions, any other question gets `fallback`. */
function play(state: PrediagnosticState, picks: Record<string, string>, fallback: string = NONE) {
  const answers = [...state.answers];
  for (let guard = 0; guard < 40; guard++) {
    const step = evaluate({ ...state, answers });
    if (step.kind !== "question") return { step, answers };
    answers.push(a(step.question.id, picks[step.question.id] ?? fallback));
  }
  throw new Error("no end");
}
const resultOf = (step: EvaluationResult) => {
  if (step.kind !== "result") throw new Error(`expected a result, got ${step.kind}`);
  return step;
};
const questionOf = (step: EvaluationResult) => {
  if (step.kind !== "question") throw new Error(`expected a question, got ${step.kind}`);
  return step.question;
};

describe("prediagnostic engine — questions", () => {
  it("starts the finance funnel with the bookkeeping situation, in FR and AR, with the two fixed answers", () => {
    const question = questionOf(evaluate(base("finance")));
    expect(question.id).toBe("ACC-S1");
    expect(question.fr).toBe("Où en est votre comptabilité aujourd'hui ?");
    expect(question.ar).toBe("أين وصلت محاسبتكم اليوم؟");
    expect(question.options.map((option) => option.id)).toEqual(["a", "b", "c", "d", "e", NONE, UNKNOWN]);
    expect(question.options.at(-2)).toMatchObject({ fr: "Aucune de ces situations" });
  });

  it("answers « none » with new situations of the same category, then closes it", () => {
    expect(questionOf(evaluate(base("finance", [a("ACC-S1", NONE)]))).id).toBe("ACC-R1");
    const after = questionOf(evaluate(base("finance", [a("ACC-S1", NONE), a("ACC-R1", NONE)])));
    expect(after.id).not.toMatch(/^ACC-[RC]1$/);
  });

  it("answers « I don't know » with simple facts, and keeps the topic to verify when still unknown", () => {
    expect(questionOf(evaluate(base("finance", [a("ACC-S1", UNKNOWN)]))).id).toBe("ACC-C1");
    const { step } = play(base("finance", [a("ACC-S1", UNKNOWN), a("ACC-C1", UNKNOWN)]), {});
    expect(resultOf(step).toVerify).toContainEqual({ question: "ACC-S1" });
  });

  it("routes a two-library domain with its routing question", () => {
    expect(questionOf(evaluate(base("customers"))).id).toBe("CLI-A1");
    expect(questionOf(evaluate(base("customers", [a("CLI-A1", "c")]))).id).toBe("COM-S1");
    expect(questionOf(evaluate(base("customers", [a("CLI-A1", "a")]))).id).toBe("SALES-S2");
    expect(questionOf(evaluate(base("operations", [a("OPS-A1", "d")]))).id).toBe("BTP-S1");
  });

  it("asks the question that best separates the leading services", () => {
    // A bank asking for clean statements points to financing: the financing question jumps ahead of the default order.
    expect(rulesV1.domains[0]?.orders.DEFAULT?.[1]).toBe("ACC-S3");
    expect(questionOf(evaluate(base("finance", [a("ACC-S1", "e")]))).id).toBe("ACC-S5");
  });

  it("deepens when two close services are tied", () => {
    const question = questionOf(evaluate(base("team", [a("HR-S1", "a"), a("HR-S2", "a"), a("HR-S3", "e"), a("HR-S4", "e")])));
    expect(question.id).toBe("HR-P1");
  });

  it("deepens after an answer that calls for it", () => {
    expect(questionOf(evaluate(base("operations", [a("OPS-A1", "d"), a("BTP-S1", "e")]))).id).toBe("BTP-P1");
  });

  it("adapts to the context: hidden options, excluded services and reduced domains", () => {
    const fine = [a("ACC-S1", "a"), a("ACC-S3", "a"), a("ACC-S2", "a"), a("ACC-S4", "a"), a("ACC-S5", "a")];
    const trade = questionOf(evaluate(base("finance", fine, "COMM", "PE")));
    expect(trade.id).toBe("ACC-S6");
    expect(trade.options.map((option) => option.id)).toEqual(["a", "b", "c", "d", "e", NONE, UNKNOWN]);
    const services = questionOf(evaluate(base("finance", fine, "SERV", "PE")));
    expect(services.id).toBe("ACC-S6");
    expect(services.options.map((option) => option.id)).toEqual(["a", "b", "c", NONE, UNKNOWN]);

    const food = play(base("quality", [], "SERV", "PE"), {}, NONE);
    expect(food.answers.map((answer) => answer.question)).not.toContain("QHSE-S5");

    const solo = play(base("team", [], "SERV", "SOLO"), {}, NONE);
    expect(solo.answers[0]?.question).toBe("HR-S2");
    expect(solo.answers.map((answer) => answer.question)).not.toContain("HR-S3");
  });
});

describe("prediagnostic engine — results", () => {
  it("finds the cause before its symptom, with the evidence that revealed each need", () => {
    const result = resultOf(evaluate(base("finance", [
      a("ACC-S1", "b"), a("ACC-S2", "e"), a("ACC-S3", "a"), a("ACC-S4", "a"), a("ACC-S5", "a"), a("ACC-S6", "a"),
    ])));
    const services = result.needs.map((need) => need.service);
    expect(services.indexOf("ACC-CLEANUP")).toBeLessThan(services.indexOf("ACC-TAX-REVIEW"));
    expect(result.needs.find((need) => need.service === "ACC-TAX-REVIEW")?.relatedTo).toBe("ACC-CLEANUP");
    expect(result.needs[0]).toMatchObject({ service: "ACC-CLEANUP", level: "NET", evidence: [a("ACC-S1", "b")] });
  });

  it("puts an urgent need first", () => {
    const result = resultOf(evaluate(base("finance", [
      a("ACC-S1", "b"), a("ACC-S2", "c"), a("ACC-S3", "a"), a("ACC-S4", "a"), a("ACC-S5", "a"), a("ACC-S6", "a"),
    ])));
    expect(result.needs[0]).toMatchObject({ service: "ACC-TAX-AUDIT", urgent: true });
    expect(result.needs.length).toBeLessThanOrEqual(3);
  });

  it("stops once a need is clear and enough questions were asked", () => {
    const { step, answers } = play(base("digital"), { "IT-S1": "c", "IT-S2": "a", "IT-S3": NONE, "IT-R3": NONE, "IT-S4": "a" });
    const result = resultOf(step);
    expect(answers.length).toBeLessThanOrEqual(rulesV1.thresholds.maxQuestions);
    expect(result.needs[0]).toMatchObject({ service: "IT-SOC-MDR", level: "NET", urgent: true });
  });

  it("proposes the related need of another domain", () => {
    const { step } = play(base("quality", [], "IND", "PE"), { "QHSE-S4": "b" }, NONE);
    expect(resultOf(step).related).toContainEqual({ service: "INS-WORK-ACC", because: a("QHSE-S4", "b") });
  });

  it("returns no need when nothing is detected", () => {
    const { step } = play(base("finance"), {}, NONE);
    expect(resultOf(step).needs).toEqual([]);
  });
});

describe("prediagnostic engine — general check-up", () => {
  it("asks one question per domain in the sector order and finds a domain", () => {
    expect(questionOf(evaluate(base("general"))).id).toBe("G-CLI");
    expect(questionOf(evaluate(base("general", [], "IND"))).id).toBe("G-QUA");
    const found = evaluate(base("general", [a("G-CLI", "b")]));
    expect(found).toMatchObject({ kind: "domain_found", domain: "customers", start: "COM", points: 3 });
  });

  it("continues when the visitor declines the proposed domain, and ends on the best two domains to verify", () => {
    const declined = { ...base("general", [a("G-CLI", "b")]), declinedDomains: ["customers" as const] };
    expect(questionOf(evaluate(declined)).id).toBe("G-ACC");
    const { step } = play(base("general"), { "G-CLI": UNKNOWN, "G-ACC": UNKNOWN }, NONE);
    const result = resultOf(step);
    expect(result.needs).toEqual([]);
    expect(result.otherDomains.map((entry) => entry.domain)).toEqual(["customers", "finance"]);
  });

  it("carries the general answers into the domain: start, hints and question count", () => {
    const state: PrediagnosticState = { ...base("customers"), generalAnswers: [a("G-CLI", "b")], start: "COM" };
    const step = evaluate(state);
    expect(step).toMatchObject({ kind: "question", asked: 1 });
    expect(questionOf(step).id).toBe("COM-S1");
  });
});

describe("prediagnostic engine — safety", () => {
  it("rejects a tampered state", () => {
    expect(() => evaluate(base("finance", [a("ACC-S1", "z")]))).toThrow(PrediagnosticInputError);
    expect(() => evaluate(base("finance", [a("IT-S1", "a")]))).toThrow(PrediagnosticInputError);
    expect(() => evaluate(base("finance", [a("ACC-S1", "a"), a("ACC-S1", "b")]))).toThrow(PrediagnosticInputError);
    expect(() => evaluate(base("finance", [], "MARS"))).toThrow(PrediagnosticInputError);
    expect(() => evaluate({ ...base("finance"), domain: "astrology" as never })).toThrow(PrediagnosticInputError);
  });

  it("always ends within the question limit, whatever the answers, context and domain", () => {
    let seed = 42;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (const domain of [...domainIds, "general" as const]) {
      for (const sector of rulesV1.sectors.map((entry) => entry.code)) {
        for (const size of rulesV1.sizes.map((entry) => entry.code)) {
          for (let run = 0; run < 3; run++) {
            const answers: Answer[] = [];
            let step = evaluate(base(domain, answers, sector, size));
            while (step.kind === "question") {
              const options = step.question.options;
              answers.push(a(step.question.id, options[Math.floor(random() * options.length)]!.id));
              step = evaluate(base(domain, answers, sector, size));
            }
            expect(answers.length).toBeLessThanOrEqual(rulesV1.thresholds.maxQuestions);
            if (step.kind === "result") expect(step.needs.length).toBeLessThanOrEqual(rulesV1.thresholds.maxNeeds);
          }
        }
      }
    }
  });
});

describe("explainPrediagnostic", () => {
  it("returns the same evaluation as evaluatePrediagnostic with the scores behind it", () => {
    const state = { domain: "finance" as const, sector: "COMM", size: "TPE", answers: [{ question: "ACC-S1", option: "b" }] };
    const explained = explainPrediagnostic(rulesV1, state);
    expect(explained.evaluation).toEqual(evaluatePrediagnostic(rulesV1, state));
    expect(explained.scores[0]).toMatchObject({ service: "ACC-CLEANUP", excluded: false });
    expect(explained.scores[0]!.score).toBeGreaterThanOrEqual(3);
    expect(explained.domainPoints).toEqual([]);
  });

  it("gives the points per domain in the general check-up", () => {
    const first = evaluatePrediagnostic(rulesV1, { domain: "general", sector: "COMM", size: "TPE", answers: [] });
    if (first.kind !== "question") throw new Error("question expected");
    const explained = explainPrediagnostic(rulesV1, { domain: "general", sector: "COMM", size: "TPE", answers: [{ question: first.question.id, option: "UNKNOWN" }] });
    expect(explained.scores).toEqual([]);
    expect(explained.domainPoints).toHaveLength(1);
    expect(explained.domainPoints[0]!.points).toBe(1);
  });
});

// Small rule set built to pin single conditions the published rules never isolate.
describe("prediagnostic engine — conditions isolated on a minimal rule set", () => {
  const text = (fr: string) => ({ fr, ar: fr });
  const option = (id: string, effects: readonly [string, number][] = [], extra: Partial<RuleOption> = {}): RuleOption => ({
    ...text(id), id, effects: effects.map(([service, delta]) => ({ service, delta })), exclude: [], urgent: false, closesCategory: false, ...extra,
  });
  const question = (id: string, options: readonly RuleOption[], kind: "S" | "G" = "S"): RuleQuestion => ({ ...text(id), id, kind, options });
  const minimal = (questions: readonly RuleQuestion[], general: readonly RuleQuestion[] = [], exclude: readonly string[] = []): PrediagnosticRules => ({
    schema: "matricia.prediagnostic.rules", version: 1, source: "test",
    thresholds: { netScore: 5, netMargin: 2, probableMin: 2, minQuestions: 1, maxQuestions: 10, maxNeeds: 5, generalDomainThreshold: 3 },
    labels: { none: text("none"), unknown: text("unknown"), generalNone: text("general none") },
    sectors: [{ code: "COMM", ...text("commerce") }], sizes: [{ code: "PE", ...text("small") }],
    domains: [{ id: "finance", libraries: [], priors: exclude.length ? [{ when: {}, exclude }] : [], questions, rootCauses: [], crossLinks: [], orders: { DEFAULT: questions.map((entry) => entry.id) } }],
    general: { domainCodes: { A: "finance", B: "digital" }, questions: general, orders: { AUTRE: general.map((entry) => entry.id.replace(/^G-/, "")) } },
  });
  const state = (answers: Answer[] = [], extra: Partial<PrediagnosticState> = {}): PrediagnosticState => ({ domain: "finance", sector: "COMM", size: "PE", answers, ...extra });

  it("shows an option that points nowhere, starts a path or carries domain points, and hides one that only targets excluded services", () => {
    const rules = minimal([question("F-S1", [
      option("plain"),
      option("excluded-only", [["X", 3]]),
      option("partly-excluded", [["X", 3], ["Y", 1]]),
      option("starts", [["X", 3]], { start: "path" }),
      option("points", [["X", 3]], { domainPoints: { domain: "finance", points: 1 } }),
    ])], [], ["X"]);
    expect(questionOf(evaluatePrediagnostic(rules, state())).options.map((entry) => entry.id)).toEqual(["plain", "partly-excluded", "starts", "points", NONE, UNKNOWN]);
  });

  it("does not keep a domain with no point among the domains to verify", () => {
    const rules = minimal([], [
      question("G-A", [option("one", [], { domainPoints: { domain: "finance", points: 1 } })], "G"),
      question("G-B", [option("zero", [], { domainPoints: { domain: "digital", points: 0 } })], "G"),
    ]);
    const step = resultOf(evaluatePrediagnostic(rules, state([a("G-A", "one"), a("G-B", "zero")], { domain: "general" })));
    expect(step.otherDomains).toEqual([{ domain: "finance", points: 1 }]);
  });

  it("carries the effects of a general answer into the domain scores", () => {
    const rules = minimal(
      [question("F-S1", [option("yes", [["Y", 1]])])],
      [question("G-A", [option("hint", [["Y", 2]], { domainPoints: { domain: "finance", points: 1 } })], "G")],
    );
    const { scores } = explainPrediagnostic(rules, state([], { generalAnswers: [a("G-A", "hint")] }));
    expect(scores).toContainEqual({ service: "Y", score: 2, urgent: false, excluded: false });
  });

  it("orders needs by urgency, then by score, even when the best score was revealed later", () => {
    const rules = minimal([
      question("F-S1", [option("first", [["EARLY", 2]])]),
      question("F-S2", [option("second", [["STRONG", 3]])]),
      question("F-S3", [option("third", [["URGENT", 2]], { urgent: true })]),
    ]);
    const step = resultOf(evaluatePrediagnostic(rules, state([a("F-S1", "first"), a("F-S2", "second"), a("F-S3", "third")])));
    expect(step.needs.map((need) => need.service)).toEqual(["URGENT", "STRONG", "EARLY"]);
  });
});
