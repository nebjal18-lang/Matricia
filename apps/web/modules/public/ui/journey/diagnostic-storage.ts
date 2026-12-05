import { diagnosticOptionIds, diagnosticQuestionIds, type DiagnosticAnswer, type DiagnosticAnswers, type DiagnosticQuestionId } from "@/modules/public/data/journey/diagnostic-contract";
import { activeDomainQuestions, isDiagnosticDomain, isSpecificDomain, type DiagnosticDomainId, type DomainTemplateKey, domainTemplateKeys } from "@/modules/public/data/journey/diagnostic-domains";
import type { PriorityKey } from "@/modules/public/data/journey/diagnostic-priorities";
export { diagnosticQuestionIds, type DiagnosticAnswer, type DiagnosticQuestionId } from "@/modules/public/data/journey/diagnostic-contract";

const parsePriority = (value: unknown): PriorityKey | undefined => value === "organization" || value === "sales" || value === "security" || value === "verify" ? value : undefined;

export const diagnosticStorageKey = "matricia.public-diagnostic.v3";
export const legacyDiagnosticStorageKeyV2 = "matricia.public-diagnostic.v2";

/** Étape d'un parcours : choix du domaine, contexte (secteur, taille), puis questions de la branche. */
export type DiagnosticStepId = "domain" | DiagnosticQuestionId | DomainTemplateKey;
export type StoredDiagnostic = {
  version: 3;
  expiresAt: number;
  step: number;
  domain: DiagnosticDomainId | null;
  /** Réponses transversales (secteur, taille, tronc « bilan général »). */
  answers: DiagnosticAnswers;
  /** Réponses aux questions catalogue du domaine choisi. */
  domainAnswers: Partial<Record<DomainTemplateKey, string>>;
  /** Priorité du bilan général choisie pour la suite (reprise dans /besoin). */
  selectedPriority?: PriorityKey;
};
/** Ancien format v2, accepté uniquement pour migration. */
export type StoredDiagnosticV2 = { version: 2; expiresAt: number; step: number; answers: DiagnosticAnswers };

const generalTrunk = diagnosticQuestionIds.filter((id) => id !== "sector" && id !== "team_size");

export const emptyDiagnostic = (now = Date.now()): StoredDiagnostic => ({ version: 3, expiresAt: now + 7 * 24 * 60 * 60 * 1000, step: 0, domain: null, answers: {}, domainAnswers: {} });

/** Séquence des étapes pour l'état courant (les approfondissements apparaissent selon les réponses). */
export function diagnosticSteps(state: Pick<StoredDiagnostic, "domain" | "domainAnswers">): DiagnosticStepId[] {
  const head: DiagnosticStepId[] = ["domain", "sector", "team_size"];
  if (state.domain === "general") return [...head, ...generalTrunk];
  if (isSpecificDomain(state.domain)) return [...head, ...activeDomainQuestions(state.domain, state.domainAnswers).map((question) => question.id)];
  return head;
}

export const isDiagnosticComplete = (state: StoredDiagnostic) => state.domain !== null && state.step >= diagnosticSteps(state).length;

const isAnswer = (value: unknown): value is DiagnosticAnswer => typeof value === "string" || Array.isArray(value) && value.every((entry) => typeof entry === "string");

function validAnswer(id: DiagnosticQuestionId, value: unknown): value is DiagnosticAnswer {
  if (!isAnswer(value)) return false;
  if (id === "next_action") return typeof value === "string" && value.length <= 500;
  const allowed = diagnosticOptionIds[id];
  return Array.isArray(value) ? value.every((entry) => allowed.includes(entry)) : allowed.includes(value);
}

function cleanAnswers(raw: unknown): DiagnosticAnswers {
  const answers: DiagnosticAnswers = {};
  if (typeof raw !== "object" || !raw) return answers;
  for (const [key, answer] of Object.entries(raw)) {
    const id = key as DiagnosticQuestionId;
    if (id === "sector" && answer === "health_social") { answers.sector = "other"; continue; }
    if (diagnosticQuestionIds.includes(id) && validAnswer(id, answer)) answers[id] = answer;
  }
  return answers;
}

function cleanDomainAnswers(domain: DiagnosticDomainId | null, raw: unknown): StoredDiagnostic["domainAnswers"] {
  const result: StoredDiagnostic["domainAnswers"] = {};
  if (!isSpecificDomain(domain) || typeof raw !== "object" || !raw) return result;
  const bank = new Map(activeDomainQuestions(domain, Object.fromEntries(domainTemplateKeys.map((key) => [key, (raw as Record<string, unknown>)[key]]))).map((question) => [question.id, question]));
  for (const [key, answer] of Object.entries(raw)) {
    const question = bank.get(key as DomainTemplateKey);
    if (question && typeof answer === "string" && question.options.includes(answer)) result[question.id] = answer;
  }
  return result;
}

/** v2 → v3 : la v2 était le tronc unique, elle devient le « bilan général » (étape décalée du choix de domaine). */
export function migrateDiagnosticV2(value: Record<string, unknown>, now = Date.now()): StoredDiagnostic | null {
  if (value.version !== 2 || typeof value.expiresAt !== "number" || value.expiresAt <= now || !Number.isInteger(value.step)) return null;
  const step = value.step as number;
  if (step < 0 || step > diagnosticQuestionIds.length) return null;
  const selectedPriority = parsePriority(value.selectedPriority);
  return { version: 3, expiresAt: value.expiresAt, step: step + 1, domain: "general", answers: cleanAnswers(value.answers), domainAnswers: {}, ...(selectedPriority ? { selectedPriority } : {}) };
}

export function parseStoredDiagnostic(raw: string | null, now = Date.now()): StoredDiagnostic | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (value.version === 2) return migrateDiagnosticV2(value, now);
    if (value.version !== 3 || typeof value.expiresAt !== "number" || value.expiresAt <= now || !Number.isInteger(value.step) || (value.step as number) < 0) return null;
    const domain = value.domain === null ? null : isDiagnosticDomain(value.domain) ? value.domain : undefined;
    if (domain === undefined) return null;
    const state: StoredDiagnostic = { version: 3, expiresAt: value.expiresAt, step: value.step as number, domain, answers: cleanAnswers(value.answers), domainAnswers: cleanDomainAnswers(domain, value.domainAnswers) };
    if (state.step > diagnosticSteps(state).length) return null;
    const selectedPriority = state.domain === "general" ? parsePriority(value.selectedPriority) : undefined;
    if (selectedPriority) state.selectedPriority = selectedPriority;
    return state;
  } catch { return null; }
}

/** Réponses au format v2 strict (8 clés), exigé par l'enregistrement du bilan général. */
export function generalAnswersForSave(state: StoredDiagnostic): DiagnosticAnswers | null {
  if (state.domain !== "general") return null;
  return diagnosticQuestionIds.every((id) => state.answers[id] !== undefined) ? { ...state.answers } : null;
}

/** Index d'étape d'une question donnée dans la séquence courante (0 si absente). */
export function diagnosticStepId(state: Pick<StoredDiagnostic, "domain" | "domainAnswers">, id: DiagnosticStepId | undefined): number {
  const index = id ? diagnosticSteps(state).indexOf(id) : -1;
  return Math.max(index, 0);
}

/** Réponses par domaine au format PUBLIC_INTAKE_V2 attendu par `save_public_domain_diagnostic_intake`. */
export function domainAnswersForSave(state: StoredDiagnostic): { domain: string; sector: string; team_size: string; responses: Record<string, string> } | null {
  if (!isSpecificDomain(state.domain) || typeof state.answers.sector !== "string" || typeof state.answers.team_size !== "string") return null;
  const questions = activeDomainQuestions(state.domain, state.domainAnswers);
  if (!questions.every((question) => typeof state.domainAnswers[question.id] === "string")) return null;
  return {
    domain: state.domain,
    sector: state.answers.sector,
    team_size: state.answers.team_size,
    responses: Object.fromEntries(questions.map((question) => [question.id, state.domainAnswers[question.id]!])),
  };
}
