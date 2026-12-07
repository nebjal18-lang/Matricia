import { domainIds, type Answer, type DomainId, type StartDomainId } from "@matricia/prediagnostic-engine";

export const adaptivePrediagnosticStorageKey = "matricia.public-prediagnostic.v4";
const retentionMs = 7 * 24 * 60 * 60 * 1000;

/** Texts of a question as it was shown, kept to recap answers and explain the result. */
export type AskedQuestion = { fr: string; ar: string; options: { id: string; fr: string; ar: string }[] };

/** Draft kept on the visitor's device only: codes of the chosen situations, never free text. */
export type AdaptiveDraft = {
  version: 4;
  expiresAt: number;
  rulesVersion: number;
  domain: StartDomainId | null;
  sector: string | null;
  size: string | null;
  answers: Answer[];
  generalAnswers: Answer[];
  declinedDomains: DomainId[];
  start?: string;
  /** The visitor reached this domain from the general check-up. */
  fromGeneral: boolean;
  asked: Record<string, AskedQuestion>;
};

export function emptyAdaptiveDraft(rulesVersion: number, now = Date.now()): AdaptiveDraft {
  return { version: 4, expiresAt: now + retentionMs, rulesVersion, domain: null, sector: null, size: null, answers: [], generalAnswers: [], declinedDomains: [], fromGeneral: false, asked: {} };
}

export function touchDraft(draft: AdaptiveDraft, now = Date.now()): AdaptiveDraft {
  return { ...draft, expiresAt: now + retentionMs };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max = 400): value is string => typeof value === "string" && value.length > 0 && value.length <= max;
const isCode = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,40}$/u.test(value);
const isDomain = (value: unknown): value is DomainId => typeof value === "string" && (domainIds as readonly string[]).includes(value);

function parseAnswers(value: unknown): Answer[] | null {
  if (!Array.isArray(value) || value.length > 40) return null;
  const answers: Answer[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || !isCode(entry.question) || !isCode(entry.option)) return null;
    answers.push({ question: entry.question, option: entry.option });
  }
  return answers;
}

function parseAsked(value: unknown): Record<string, AskedQuestion> | null {
  if (!isRecord(value)) return null;
  const asked: Record<string, AskedQuestion> = {};
  for (const [id, entry] of Object.entries(value)) {
    if (!isCode(id) || !isRecord(entry) || !isText(entry.fr) || !isText(entry.ar) || !Array.isArray(entry.options) || entry.options.length > 8) return null;
    const options: AskedQuestion["options"] = [];
    for (const option of entry.options) {
      if (!isRecord(option) || !isCode(option.id) || !isText(option.fr) || !isText(option.ar)) return null;
      options.push({ id: option.id, fr: option.fr, ar: option.ar });
    }
    asked[id] = { fr: entry.fr, ar: entry.ar, options };
  }
  return asked;
}

/** Reads a stored draft; anything malformed or expired is dropped rather than half-restored. */
export function parseAdaptiveDraft(raw: string | null, now = Date.now()): AdaptiveDraft | null {
  if (!raw) return null;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!isRecord(value) || value.version !== 4 || typeof value.expiresAt !== "number" || value.expiresAt <= now) return null;
  if (typeof value.rulesVersion !== "number" || !Number.isInteger(value.rulesVersion) || value.rulesVersion < 1) return null;
  const domain = value.domain === null || value.domain === "general" || isDomain(value.domain) ? value.domain : undefined;
  if (domain === undefined) return null;
  const sector = value.sector === null || isCode(value.sector) ? value.sector : undefined;
  const size = value.size === null || isCode(value.size) ? value.size : undefined;
  if (sector === undefined || size === undefined) return null;
  const answers = parseAnswers(value.answers), generalAnswers = parseAnswers(value.generalAnswers), asked = parseAsked(value.asked);
  if (!answers || !generalAnswers || !asked) return null;
  if (!Array.isArray(value.declinedDomains) || !value.declinedDomains.every(isDomain)) return null;
  if (value.start !== undefined && !isCode(value.start)) return null;
  return {
    version: 4,
    expiresAt: value.expiresAt,
    rulesVersion: value.rulesVersion,
    domain,
    sector,
    size,
    answers,
    generalAnswers,
    declinedDomains: [...new Set(value.declinedDomains)],
    ...(typeof value.start === "string" ? { start: value.start } : {}),
    fromGeneral: value.fromGeneral === true,
    asked,
  };
}

/** Number of situations chosen so far, shown when offering to resume. */
export function answeredCount(draft: AdaptiveDraft): number {
  return draft.answers.length + draft.generalAnswers.length;
}

function withoutStart(draft: AdaptiveDraft): AdaptiveDraft {
  const copy = { ...draft };
  delete copy.start;
  return copy;
}

/** Moves from the general check-up to a domain, carrying the general answers into it. */
export function switchToDomain(draft: AdaptiveDraft, domain: DomainId, start?: string): AdaptiveDraft {
  const generalAnswers = draft.domain === "general" ? draft.answers : draft.generalAnswers;
  return { ...withoutStart(draft), domain, answers: [], generalAnswers, fromGeneral: generalAnswers.length > 0, ...(start ? { start } : {}) };
}

/**
 * Steps back one answer. Before the first question of a domain reached from the general check-up, the
 * visitor returns to the general check-up as it was, which shows again the proposal that led there.
 */
export function stepBack(draft: AdaptiveDraft): AdaptiveDraft | "setup" {
  if (draft.answers.length > 0) return { ...draft, answers: draft.answers.slice(0, -1) };
  if (draft.fromGeneral && draft.generalAnswers.length > 0) {
    return { ...withoutStart(draft), domain: "general", answers: draft.generalAnswers, generalAnswers: [], fromGeneral: false };
  }
  return "setup";
}
