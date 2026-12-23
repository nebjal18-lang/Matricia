import { domainIds, NONE, UNKNOWN, type Answer, type DomainId, type PrediagnosticRules, type PrediagnosticState, type RuleQuestion } from "./types";

/**
 * Maturity score out of 100 of a company, by dimension. A dimension is a domain of the prediagnostic
 * (finance, digital, customers, legal_risk, team, operations, quality). Everything here is a pure function of the
 * published rules and of the answers: the same answers under the same rules version give the same score.
 *
 * How an answer counts:
 *  - "none of these situations" is a healthy answer: 100 points;
 *  - a situation costs `pointsPerDelta` points per weight of its heaviest positive effect (a weight of +2 costs
 *    50 points with the default of 25), never below 0;
 *  - "I don't know" is left out of the score and lowers the reliability instead of the score;
 *  - a routing question (kind "A") only says where to look next: it is not a measure and counts for nothing;
 *  - a general check-up question counts for the dimension it is about;
 *  - a situation flagged urgent caps the dimension (default 59), whatever the other answers are;
 *  - a question may weigh 1 to 3 (default 1) and may be left out of the common score (`scored: false`), as the
 *    questions a franchise adds for its territory are, so that the note stays comparable between territories.
 * The dimension score is shown only when the reliability reaches `minReliability`; below it, the dimension is "to confirm".
 */
export type ScoreBand = "GOOD" | "ATTENTION" | "IMPORTANT" | "CRITICAL";
export type ScoringRules = {
  pointsPerDelta: number;
  urgentCap: number;
  /** Share, in percent, of the weight of the answers that must be real answers for a score to be shown. */
  minReliability: number;
  bands: { good: number; attention: number; important: number };
  /** Weight of each dimension in the overall score; a dimension that is not listed weighs 1. */
  dimensionWeights?: Readonly<Partial<Record<DomainId, number>>>;
};
export const defaultScoring: ScoringRules = {
  pointsPerDelta: 25,
  urgentCap: 59,
  minReliability: 50,
  bands: { good: 80, attention: 60, important: 40 },
};

export type DimensionScore = {
  domain: DomainId;
  /** 0 to 100, or null when the reliability is too low to show a score. */
  score: number | null;
  reliability: number;
  band: ScoreBand | null;
  status: "SCORED" | "TO_CONFIRM";
  /** The dimension was capped by an urgent situation. */
  capped: boolean;
  answered: number;
  unknown: number;
  findings: readonly { question: string; option: string; points: number; urgent: boolean }[];
};
export type MaturityScore = {
  rulesVersion: number;
  /** Weighted mean of the scored dimensions, or null when none can be shown. */
  overall: number | null;
  overallBand: ScoreBand | null;
  overallReliability: number;
  dimensions: readonly DimensionScore[];
};

export function scoringOf(rules: PrediagnosticRules): ScoringRules {
  const custom = (rules as PrediagnosticRules & { scoring?: Partial<ScoringRules> }).scoring;
  return { ...defaultScoring, ...custom, bands: { ...defaultScoring.bands, ...custom?.bands } };
}

export function bandOf(score: number, scoring: ScoringRules): ScoreBand {
  if (score >= scoring.bands.good) return "GOOD";
  if (score >= scoring.bands.attention) return "ATTENTION";
  if (score >= scoring.bands.important) return "IMPORTANT";
  return "CRITICAL";
}

const round = (value: number) => Math.round(value * 10) / 10;

const generalDomainOf = (rules: PrediagnosticRules, questionId: string): DomainId | undefined => rules.general.domainCodes[questionId.replace(/^G-/u, "")];

function questionsOf(rules: PrediagnosticRules, domainId: DomainId) {
  const own = rules.domains.find((entry) => entry.id === domainId)?.questions ?? [];
  const general = rules.general.questions.filter((question) => generalDomainOf(rules, question.id) === domainId);
  return new Map<string, RuleQuestion>([...own, ...general].map((question) => [question.id, question]));
}

/** Score of one dimension from the answers given in that domain. */
export function scoreDimension(rules: PrediagnosticRules, domainId: DomainId, answers: readonly Answer[]): DimensionScore {
  const scoring = scoringOf(rules);
  const questions = questionsOf(rules, domainId);
  let weighted = 0;
  let weights = 0;
  let unknownWeight = 0;
  let unknown = 0;
  let answered = 0;
  let urgent = false;
  const findings: DimensionScore["findings"][number][] = [];
  for (const answer of answers) {
    const question = questions.get(answer.question);
    if (!question || question.kind === "A" || (question as RuleQuestion & { scored?: boolean }).scored === false) continue;
    const weight = Math.min(3, Math.max(1, (question as RuleQuestion & { weight?: number }).weight ?? 1));
    if (answer.option === UNKNOWN) {
      unknown += 1;
      unknownWeight += weight;
      continue;
    }
    answered += 1;
    if (answer.option === NONE) {
      weighted += 100 * weight;
      weights += weight;
      continue;
    }
    const option = question.options.find((entry) => entry.id === answer.option);
    if (!option) continue;
    const heaviest = Math.max(0, ...option.effects.map((effect) => effect.delta));
    const points = Math.max(0, 100 - scoring.pointsPerDelta * heaviest);
    weighted += points * weight;
    weights += weight;
    if (option.urgent) urgent = true;
    findings.push({ question: question.id, option: option.id, points, urgent: option.urgent });
  }
  const totalWeight = weights + unknownWeight;
  const reliability = totalWeight === 0 ? 0 : round((weights / totalWeight) * 100);
  const confirmed = weights > 0 && reliability >= scoring.minReliability;
  const raw = weights === 0 ? 0 : weighted / weights;
  const capped = confirmed && urgent && raw > scoring.urgentCap;
  const score = confirmed ? round(Math.min(raw, urgent ? scoring.urgentCap : 100)) : null;
  return {
    domain: domainId,
    score,
    reliability,
    band: score === null ? null : bandOf(score, scoring),
    status: confirmed ? "SCORED" : "TO_CONFIRM",
    capped,
    answered,
    unknown,
    findings,
  };
}

/** Score of a whole prediagnostic state, as evaluated: every answer counts for the dimension it is about. */
export function scorePrediagnostic(rules: PrediagnosticRules, state: PrediagnosticState): MaturityScore {
  const answersByDomain: Partial<Record<DomainId, Answer[]>> = {};
  const add = (domain: DomainId | undefined, answer: Answer) => { if (domain) (answersByDomain[domain] ??= []).push(answer); };
  for (const answer of state.domain === "general" ? state.answers : state.generalAnswers ?? []) add(generalDomainOf(rules, answer.question), answer);
  if (state.domain !== "general") for (const answer of state.answers) add(state.domain, answer);
  return scoreMaturity(rules, answersByDomain);
}

/** Overall score from the answers of each explored domain. A domain with no answer is not evaluated. */
export function scoreMaturity(rules: PrediagnosticRules, answersByDomain: Readonly<Partial<Record<DomainId, readonly Answer[]>>>): MaturityScore {
  const scoring = scoringOf(rules);
  const dimensions = domainIds
    .filter((domain) => (answersByDomain[domain]?.length ?? 0) > 0)
    .map((domain) => scoreDimension(rules, domain, answersByDomain[domain] ?? []));
  const scored = dimensions.filter((dimension): dimension is DimensionScore & { score: number } => dimension.score !== null);
  const weightOf = (domain: DomainId) => scoring.dimensionWeights?.[domain] ?? 1;
  const totalWeight = scored.reduce((sum, dimension) => sum + weightOf(dimension.domain), 0);
  const overall = totalWeight === 0 ? null : round(scored.reduce((sum, dimension) => sum + dimension.score * weightOf(dimension.domain), 0) / totalWeight);
  const reliabilities = dimensions.map((dimension) => dimension.reliability);
  return {
    rulesVersion: rules.version,
    overall,
    overallBand: overall === null ? null : bandOf(overall, scoring),
    overallReliability: reliabilities.length === 0 ? 0 : round(reliabilities.reduce((sum, value) => sum + value, 0) / reliabilities.length),
    dimensions,
  };
}
