import {
  NONE, UNKNOWN, domainIds,
  type Answer, type AnswerMatch, type Condition, type ContextMatch, type DomainId, type EvaluationResult, type Need,
  type PrediagnosticExplanation, type PrediagnosticRules, type PrediagnosticScore, type PrediagnosticState, type PresentedQuestion, type RuleDomain, type RuleOption, type RuleQuestion,
} from "./types";

export class PrediagnosticInputError extends Error {
  constructor(readonly code: "PREDIAGNOSTIC_INVALID_STATE" | "PREDIAGNOSTIC_INVALID_ANSWER") {
    super(code);
    this.name = "PrediagnosticInputError";
  }
}

type Context = { sector: string; size: string };
type AnswerMap = ReadonlyMap<string, string>;

type ServiceScore = { service: string; score: number; hit3: boolean; urgent: boolean; evidence: Answer[]; firstSeen: number };

const matchesContext = (match: ContextMatch, context: Context) =>
  (!match.sector || match.sector.includes(context.sector)) && (!match.size || match.size.includes(context.size));
const answered = (match: AnswerMatch, answers: AnswerMap) => {
  const value = answers.get(match.question);
  return value !== undefined && match.options.includes(value);
};
const matches = (condition: Condition, context: Context, answers: AnswerMap) =>
  matchesContext(condition, context)
  && (!condition.answer || answered(condition.answer, answers))
  && (!condition.notAnswer || !answered(condition.notAnswer, answers));

/** `ACC-S1` -> `ACC-1`; questions sharing it belong to the same category. */
const categoryOf = (id: string) => id.replace(/-[SRCPA](\d)$/, "-$1");
const sibling = (id: string, kind: "R" | "C") => id.replace(/-S(\d)$/, `-${kind}$1`);

class Scoreboard {
  private readonly scores = new Map<string, ServiceScore>();
  readonly excluded = new Set<string>();
  private order = 0;

  add(service: string, delta: number, answer?: Answer, urgent = false) {
    const entry = this.scores.get(service) ?? { service, score: 0, hit3: false, urgent: false, evidence: [], firstSeen: Number.MAX_SAFE_INTEGER };
    entry.score += delta;
    if (answer && delta > 0) {
      entry.evidence.push(answer);
      entry.firstSeen = Math.min(entry.firstSeen, this.order++);
      if (delta >= 3) entry.hit3 = true;
      if (urgent) entry.urgent = true;
    }
    this.scores.set(service, entry);
  }

  /** Every scored service, best score first, for the administration simulator. */
  snapshot(): PrediagnosticScore[] {
    return [...this.scores.values()]
      .sort((a, b) => b.score - a.score || a.service.localeCompare(b.service))
      .map((entry) => ({ service: entry.service, score: entry.score, urgent: entry.urgent, excluded: this.excluded.has(entry.service) }));
  }

  /** Detected services, best score first. */
  ranking(): ServiceScore[] {
    return [...this.scores.values()]
      .filter((entry) => !this.excluded.has(entry.service) && entry.score > 0 && entry.evidence.length > 0)
      .sort((a, b) => b.score - a.score || a.firstSeen - b.firstSeen || a.service.localeCompare(b.service));
  }
}

/** A need is clear when a situation designates it directly (+3) and nothing contradicted it, or when signals add up. */
function isNet(rules: PrediagnosticRules, entry: ServiceScore) {
  return entry.score >= rules.thresholds.netScore || (entry.hit3 && entry.score >= 3);
}

/** The path can stop when the leading need is clear and ahead of the next one. */
function isSettled(rules: PrediagnosticRules, first: ServiceScore | undefined, second: ServiceScore | undefined) {
  return first !== undefined && isNet(rules, first) && first.score - (second?.score ?? 0) >= rules.thresholds.netMargin;
}

/** Options of a question as the visitor sees them in this context. */
function visibleOptions(question: RuleQuestion, context: Context, excluded: ReadonlySet<string>): RuleOption[] {
  const hidden = new Set((question.hideOptions ?? []).filter((rule) => matchesContext(rule, context)).flatMap((rule) => rule.options));
  return question.options.filter((option) => {
    if (hidden.has(option.id)) return false;
    if (option.start || option.domainPoints) return true;
    const referenced = [...option.effects.map((effect) => effect.service), ...option.exclude];
    return referenced.length === 0 || referenced.some((service) => !excluded.has(service));
  });
}

function present(rules: PrediagnosticRules, question: RuleQuestion, context: Context, excluded: ReadonlySet<string>): PresentedQuestion {
  const overrides = (question.labelOverrides ?? []).filter((rule) => matchesContext(rule, context));
  const none = question.kind === "G" ? rules.labels.generalNone : rules.labels.none;
  return {
    id: question.id, kind: question.kind, fr: question.fr, ar: question.ar,
    options: [
      ...visibleOptions(question, context, excluded).map((option) => {
        const override = overrides.find((rule) => rule.option === option.id);
        return { id: option.id, fr: override?.fr ?? option.fr, ar: override?.ar ?? option.ar };
      }),
      { id: NONE, ...none },
      { id: UNKNOWN, ...rules.labels.unknown },
    ],
  };
}

function isVisible(question: RuleQuestion, context: Context, answers: AnswerMap, excluded: ReadonlySet<string>) {
  if ((question.hide ?? []).some((condition) => matches(condition, context, answers))) return false;
  if (question.show && !question.show.some((condition) => matches(condition, context, answers))) return false;
  return visibleOptions(question, context, excluded).some((option) =>
    option.start !== undefined || option.domainPoints !== undefined || option.effects.some((effect) => effect.delta > 0 && !excluded.has(effect.service)));
}

function checkState(rules: PrediagnosticRules, state: PrediagnosticState) {
  if (!rules.sectors.some((sector) => sector.code === state.sector) || !rules.sizes.some((size) => size.code === state.size)) {
    throw new PrediagnosticInputError("PREDIAGNOSTIC_INVALID_STATE");
  }
  if (state.domain !== "general" && !domainIds.includes(state.domain)) throw new PrediagnosticInputError("PREDIAGNOSTIC_INVALID_STATE");
  const all = [...(state.generalAnswers ?? []), ...state.answers];
  if (new Set(all.map((answer) => answer.question)).size !== all.length) throw new PrediagnosticInputError("PREDIAGNOSTIC_INVALID_ANSWER");
}

/** Validates one answer against the question shown at that point. */
function accept(rules: PrediagnosticRules, question: RuleQuestion | undefined, answer: Answer, context: Context, excluded: ReadonlySet<string>): RuleOption | typeof NONE | typeof UNKNOWN {
  if (!question) throw new PrediagnosticInputError("PREDIAGNOSTIC_INVALID_ANSWER");
  if (answer.option === NONE || answer.option === UNKNOWN) return answer.option;
  const option = visibleOptions(question, context, excluded).find((candidate) => candidate.id === answer.option);
  if (!option) throw new PrediagnosticInputError("PREDIAGNOSTIC_INVALID_ANSWER");
  return option;
}

function generalPoints(rules: PrediagnosticRules, answers: readonly Answer[], context: Context) {
  const points = new Map<DomainId, number>();
  const starts = new Map<DomainId, string>();
  const questions = new Map(rules.general.questions.map((question) => [question.id, question]));
  for (const answer of answers) {
    const question = questions.get(answer.question);
    const accepted = accept(rules, question, answer, context, new Set());
    const domain = rules.general.domainCodes[answer.question.replace(/^G-/, "")];
    if (!domain) throw new PrediagnosticInputError("PREDIAGNOSTIC_INVALID_ANSWER");
    if (accepted === UNKNOWN) points.set(domain, (points.get(domain) ?? 0) + 1);
    if (typeof accepted === "object" && accepted.domainPoints) {
      points.set(domain, (points.get(domain) ?? 0) + accepted.domainPoints.points);
      if (accepted.start) starts.set(domain, accepted.start);
    }
  }
  return { points, starts };
}

type Trace = { scores: PrediagnosticScore[]; domainPoints: { domain: DomainId; points: number }[] };

function evaluateGeneral(rules: PrediagnosticRules, state: PrediagnosticState, trace?: Trace): EvaluationResult {
  const context = { sector: state.sector, size: state.size };
  const { points, starts } = generalPoints(rules, state.answers, context);
  if (trace) trace.domainPoints = [...points.entries()].sort((a, b) => b[1] - a[1]).map(([domain, value]) => ({ domain, points: value }));
  const declined = new Set(state.declinedDomains ?? []);
  const found = [...points.entries()]
    .filter(([domain, value]) => value >= rules.thresholds.generalDomainThreshold && !declined.has(domain))
    .sort((a, b) => b[1] - a[1])[0];
  if (found) {
    const start = starts.get(found[0]);
    return { kind: "domain_found", domain: found[0], points: found[1], ...(start ? { start } : {}), rulesVersion: rules.version };
  }
  const order = rules.general.orders[state.sector] ?? rules.general.orders.AUTRE ?? [];
  const asked = new Set(state.answers.map((answer) => answer.question));
  const next = order.map((code) => rules.general.questions.find((question) => question.id === `G-${code}`))
    .find((question): question is RuleQuestion => !!question && !asked.has(question.id) && isVisible(question, context, new Map(), new Set()));
  if (next && state.answers.length < rules.thresholds.maxQuestions) {
    return { kind: "question", question: present(rules, next, context, new Set()), asked: state.answers.length, maxQuestions: rules.thresholds.maxQuestions, rulesVersion: rules.version };
  }
  const best = [...points.entries()].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]).slice(0, 2);
  return {
    kind: "result", domain: "general", needs: [], related: [],
    toVerify: best.map(([domain]) => ({ question: `G-${Object.entries(rules.general.domainCodes).find(([, id]) => id === domain)?.[0] ?? ""}` })),
    otherDomains: best.map(([domain, value]) => ({ domain, points: value })),
    rulesVersion: rules.version,
  };
}

function evaluateDomain(rules: PrediagnosticRules, domain: RuleDomain, state: PrediagnosticState, trace?: Trace): EvaluationResult {
  const context = { sector: state.sector, size: state.size };
  const { thresholds } = rules;
  const board = new Scoreboard();
  const questions = new Map(domain.questions.map((question) => [question.id, question]));
  const domainServices = new Set(domain.questions.flatMap((question) => question.options.flatMap((option) => option.effects.map((effect) => effect.service))));

  for (const prior of domain.priors) {
    if (!matchesContext(prior.when, context)) continue;
    for (const effect of prior.effects ?? []) board.add(effect.service, effect.delta);
    for (const service of prior.exclude ?? []) board.excluded.add(service);
    if (prior.keepOnly) for (const service of domainServices) if (!prior.keepOnly.includes(service)) board.excluded.add(service);
  }

  const general = state.generalAnswers ?? [];
  const generalQuestions = new Map(rules.general.questions.map((question) => [question.id, question]));
  for (const answer of general) {
    const accepted = accept(rules, generalQuestions.get(answer.question), answer, context, new Set());
    if (typeof accepted === "object") for (const effect of accepted.effects) board.add(effect.service, effect.delta, answer, accepted.urgent);
  }

  const answerMap = new Map<string, string>();
  const closed = new Set<string>();
  const toVerify: string[] = [];
  const pending: string[] = [];
  let start = state.start;

  for (const answer of state.answers) {
    const question = questions.get(answer.question);
    const accepted = accept(rules, question, answer, context, board.excluded);
    if (!question) throw new PrediagnosticInputError("PREDIAGNOSTIC_INVALID_ANSWER");
    const shown = visibleOptions(question, context, board.excluded);
    answerMap.set(answer.question, answer.option);
    pending.splice(0, pending.length, ...pending.filter((id) => id !== question.id));
    const category = categoryOf(question.id);
    if (accepted === NONE) {
      if (question.kind === "S") {
        const touched = new Set(shown.flatMap((option) => option.effects.filter((effect) => effect.delta > 0).map((effect) => effect.service)));
        for (const service of touched) board.add(service, -1);
        const relance = sibling(question.id, "R");
        if (questions.has(relance)) pending.push(relance);
        else closed.add(category);
      } else if (question.kind === "R" || question.kind === "C") {
        closed.add(category);
      }
      continue;
    }
    if (accepted === UNKNOWN) {
      const check = sibling(question.id, "C");
      if (question.kind === "S" && questions.has(check)) pending.push(check);
      else if (question.kind !== "A") toVerify.push(question.kind === "S" ? question.id : question.id.replace(/-[RCP](\d)$/, "-S$1"));
      continue;
    }
    for (const effect of accepted.effects) board.add(effect.service, effect.delta, answer, accepted.urgent);
    for (const service of accepted.exclude) board.excluded.add(service);
    if (accepted.closesCategory) closed.add(category);
    if (accepted.start) start = accepted.start;
  }

  const asked = general.length + state.answers.length;
  const ranking = board.ranking();
  if (trace) trace.scores = board.snapshot();
  const ask = (question: RuleQuestion): EvaluationResult => ({
    kind: "question", question: present(rules, question, context, board.excluded), asked, maxQuestions: thresholds.maxQuestions, rulesVersion: rules.version,
  });
  const askable = (question: RuleQuestion | undefined): question is RuleQuestion =>
    !!question && !answerMap.has(question.id) && isVisible(question, context, answerMap, board.excluded);

  if (asked < thresholds.maxQuestions) {
    const followUp = pending.map((id) => questions.get(id)).find(askable);
    if (followUp) return ask(followUp);
    const triggered = domain.questions.find((question) => question.kind === "P" && question.trigger?.answer && answered(question.trigger.answer, answerMap) && askable(question));
    if (triggered) return ask(triggered);
    if (domain.routingQuestion && start === undefined) {
      const routing = questions.get(domain.routingQuestion);
      if (askable(routing)) return ask(routing);
    }

    const [first, second] = ranking;
    const settled = isSettled(rules, first, second);
    if (!(settled && asked >= thresholds.minQuestions)) {
      const tie = domain.questions.find((question) => {
        const pair = question.trigger?.tiedServices;
        if (question.kind !== "P" || !pair || !first || !second || !askable(question)) return false;
        return pair.includes(first.service) && pair.includes(second.service) && first.score - second.score <= 1 && second.score >= thresholds.probableMin;
      });
      if (tie) return ask(tie);

      const order = (start && domain.orders[start]) ?? domain.orders[state.sector] ?? domain.orders[state.size] ?? domain.orders.DEFAULT ?? [];
      const rank = (id: string) => {
        const index = order.indexOf(id);
        return index < 0 ? order.length + domain.questions.findIndex((question) => question.id === id) : index;
      };
      const candidates = domain.questions
        .filter((question) => question.kind === "S" && !closed.has(categoryOf(question.id)) && askable(question))
        .sort((a, b) => rank(a.id) - rank(b.id));
      const top = new Set(ranking.slice(0, 4).map((entry) => entry.service));
      const touch = (question: RuleQuestion) => new Set(visibleOptions(question, context, board.excluded)
        .flatMap((option) => option.effects.filter((effect) => effect.delta > 0 && top.has(effect.service)).map((effect) => effect.service))).size;
      let best: RuleQuestion | undefined;
      let bestTouch = -1;
      for (const candidate of candidates) {
        const value = top.size === 0 ? 0 : touch(candidate);
        if (value > bestTouch) { best = candidate; bestTouch = value; }
      }
      if (best) return ask(best);
    }
  }

  return result(rules, domain, state, board, ranking, answerMap, toVerify);
}

function result(
  rules: PrediagnosticRules, domain: RuleDomain, state: PrediagnosticState, board: Scoreboard,
  ranking: readonly ServiceScore[], answers: AnswerMap, toVerify: readonly string[],
): EvaluationResult {
  const context = { sector: state.sector, size: state.size };
  const detected = ranking.filter((entry) => entry.score >= rules.thresholds.probableMin);
  const level = new Map(detected.map((entry) => [entry.service, isNet(rules, entry) ? "NET" as const : "PROBABLE" as const]));
  const ordered = [...detected].sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.score - a.score || a.firstSeen - b.firstSeen);
  const relatedTo = new Map<string, string>();
  for (const rule of domain.rootCauses) {
    const causeIndex = ordered.findIndex((entry) => entry.service === rule.cause);
    const linkedIndex = ordered.findIndex((entry) => entry.service === rule.linked);
    if (causeIndex < 0 || linkedIndex < 0 || (rule.when && !matches(rule.when, context, answers))) continue;
    relatedTo.set(rule.linked, rule.cause);
    if (causeIndex > linkedIndex) {
      const [cause] = ordered.splice(causeIndex, 1);
      if (cause) ordered.splice(linkedIndex, 0, cause);
    }
  }
  const needs: Need[] = ordered.slice(0, rules.thresholds.maxNeeds).map((entry) => {
    const parent = relatedTo.get(entry.service);
    return {
      service: entry.service, level: level.get(entry.service) ?? "PROBABLE", score: entry.score, urgent: entry.urgent, evidence: entry.evidence,
      ...(parent ? { relatedTo: parent } : {}),
    };
  });
  const shown = new Set(needs.map((need) => need.service));
  const related = domain.crossLinks
    .filter((link) => answered(link, answers) && !shown.has(link.service) && !board.excluded.has(link.service))
    .map((link) => ({ service: link.service, because: { question: link.question, option: answers.get(link.question) ?? "" } }));

  const otherDomains = state.generalAnswers
    ? [...generalPoints(rules, state.generalAnswers, context).points.entries()]
      .filter(([id, points]) => id !== domain.id && points >= 2)
      .sort((a, b) => b[1] - a[1])
      .map(([id, points]) => ({ domain: id, points }))
    : [];

  return { kind: "result", domain: domain.id, needs, related, toVerify: [...new Set(toVerify)].map((question) => ({ question })), otherDomains, rulesVersion: rules.version };
}

/**
 * Pure evaluation of a prediagnostic state: returns the next question, the domain found by the
 * general check-up, or the detected needs. Throws PrediagnosticInputError on a tampered state.
 */
export function evaluatePrediagnostic(rules: PrediagnosticRules, state: PrediagnosticState): EvaluationResult {
  return evaluate(rules, state);
}

/**
 * Same evaluation, with the scores behind it: every scored service (excluded ones flagged) in a domain,
 * the points per domain in the general check-up. Used by the administration simulator only.
 */
export function explainPrediagnostic(rules: PrediagnosticRules, state: PrediagnosticState): PrediagnosticExplanation {
  const trace: Trace = { scores: [], domainPoints: [] };
  const evaluation = evaluate(rules, state, trace);
  return { evaluation, scores: trace.scores, domainPoints: trace.domainPoints };
}

function evaluate(rules: PrediagnosticRules, state: PrediagnosticState, trace?: Trace): EvaluationResult {
  checkState(rules, state);
  if (state.domain === "general") return evaluateGeneral(rules, state, trace);
  const domain = rules.domains.find((candidate) => candidate.id === state.domain);
  if (!domain) throw new PrediagnosticInputError("PREDIAGNOSTIC_INVALID_STATE");
  return evaluateDomain(rules, domain, state, trace);
}
