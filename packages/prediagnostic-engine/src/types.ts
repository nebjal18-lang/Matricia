/**
 * Rules of the intelligent prediagnostic (docs/refonte-sans-catalogue/PLAN_PREDIAGNOSTIC_INTELLIGENT.md).
 * A rules document is versioned and immutable once published; the engine never mutates it.
 */

export const domainIds = ["finance", "digital", "customers", "legal_risk", "team", "operations", "quality"] as const;
export type DomainId = typeof domainIds[number];
export type StartDomainId = DomainId | "general";

export type Bilingual = { fr: string; ar: string };

export type ContextMatch = { sector?: readonly string[]; size?: readonly string[] };
export type AnswerMatch = { question: string; options: readonly string[] };
export type Condition = ContextMatch & { answer?: AnswerMatch; notAnswer?: AnswerMatch };

export type Effect = { service: string; delta: number };

export type RuleOption = Bilingual & {
  id: string;
  effects: readonly Effect[];
  exclude: readonly string[];
  urgent: boolean;
  closesCategory: boolean;
  start?: string;
  domainPoints?: { domain: string; points: number };
};

/** S situation, R relance after "none", C fact check after "unknown", P deepening, A routing, G general. */
export type QuestionKind = "S" | "R" | "C" | "P" | "A" | "G";

export type RuleQuestion = Bilingual & {
  id: string;
  kind: QuestionKind;
  options: readonly RuleOption[];
  trigger?: { tiedServices?: readonly [string, string]; answer?: AnswerMatch };
  hide?: readonly Condition[];
  show?: readonly Condition[];
  hideOptions?: readonly (ContextMatch & { options: readonly string[] })[];
  labelOverrides?: readonly (ContextMatch & Bilingual & { option: string })[];
};

export type Prior = { when: ContextMatch; effects?: readonly Effect[]; exclude?: readonly string[]; keepOnly?: readonly string[] };

export type RuleDomain = {
  id: DomainId;
  libraries: readonly string[];
  routingQuestion?: string;
  priors: readonly Prior[];
  questions: readonly RuleQuestion[];
  rootCauses: readonly { cause: string; linked: string; when?: Condition }[];
  crossLinks: readonly { question: string; options: readonly string[]; service: string }[];
  /** Question order by start key; DEFAULT, a start key, a sector or a size code. */
  orders: Readonly<Record<string, readonly string[]>>;
};

export type Thresholds = {
  netScore: number;
  netMargin: number;
  probableMin: number;
  minQuestions: number;
  maxQuestions: number;
  maxNeeds: number;
  generalDomainThreshold: number;
};

export type PrediagnosticRules = {
  schema: "matricia.prediagnostic.rules";
  version: number;
  source: string;
  thresholds: Thresholds;
  labels: { none: Bilingual; unknown: Bilingual; generalNone: Bilingual };
  sectors: readonly (Bilingual & { code: string })[];
  sizes: readonly (Bilingual & { code: string })[];
  domains: readonly RuleDomain[];
  general: {
    domainCodes: Readonly<Record<string, DomainId>>;
    questions: readonly RuleQuestion[];
    orders: Readonly<Record<string, readonly string[]>>;
  };
};

/** Reserved answers shown under every question. */
export const NONE = "NONE";
export const UNKNOWN = "UNKNOWN";

export type Answer = { question: string; option: string };

export type PrediagnosticState = {
  domain: StartDomainId;
  sector: string;
  size: string;
  /** Answers given in the general check-up before switching to a domain, in order. */
  generalAnswers?: readonly Answer[];
  /** Domains the visitor chose not to explore when the general check-up proposed them. */
  declinedDomains?: readonly DomainId[];
  /** Answers in the domain, in order. */
  answers: readonly Answer[];
  /** Start key carried from the general check-up when the visitor switched to a domain. */
  start?: string;
};

export type PresentedOption = Bilingual & { id: string };
export type PresentedQuestion = Bilingual & { id: string; kind: QuestionKind; options: readonly PresentedOption[] };

export type NeedLevel = "NET" | "PROBABLE";
export type Need = {
  service: string;
  level: NeedLevel;
  score: number;
  urgent: boolean;
  evidence: readonly Answer[];
  relatedTo?: string;
};

/** A service score as the administration simulator shows it. */
export type PrediagnosticScore = { service: string; score: number; urgent: boolean; excluded: boolean };

export type EvaluationResult =
  | { kind: "question"; question: PresentedQuestion; asked: number; maxQuestions: number; rulesVersion: number }
  | { kind: "domain_found"; domain: DomainId; start?: string; points: number; rulesVersion: number }
  | {
      kind: "result";
      domain: StartDomainId;
      needs: readonly Need[];
      related: readonly { service: string; because: Answer }[];
      toVerify: readonly { question: string }[];
      /** General check-up: other domains worth a look, best first. */
      otherDomains: readonly { domain: DomainId; points: number }[];
      rulesVersion: number;
    };

export type PrediagnosticExplanation = {
  evaluation: EvaluationResult;
  scores: readonly PrediagnosticScore[];
  domainPoints: readonly { domain: DomainId; points: number }[];
};
