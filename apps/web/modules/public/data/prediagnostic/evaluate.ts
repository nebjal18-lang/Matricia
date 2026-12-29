import { z } from "zod";
import {
  domainIds,
  evaluatePrediagnostic,
  PrediagnosticInputError,
  scorePrediagnostic,
  type DomainId,
  type EvaluationResult,
  type MaturityScore,
  type PrediagnosticRules,
  type PrediagnosticState,
} from "@matricia/prediagnostic-engine";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { canonicalizePublicNeedClassification } from "@/modules/public/data/need-intent/model";

/** Most answers a visitor can send: general check-up and domain together stay far below this. */
const maxAnswers = 40;

const answerSchema = z.object({
  question: z.string().regex(/^[A-Z]{1,6}-[A-Z]{1,4}\d{0,2}$/u),
  option: z.string().regex(/^(?:[a-f]|NONE|UNKNOWN)$/u),
}).strict();

const domainSchema = z.enum(domainIds);

/** State a visitor sends at each step. It never holds personal data: only codes of chosen situations. */
export const prediagnosticStepSchema = z.object({
  locale: z.enum(["fr", "ar"]),
  rulesVersion: z.number().int().positive(),
  domain: z.union([domainSchema, z.literal("general")]),
  sector: z.string().regex(/^[A-Z]{2,8}$/u),
  size: z.string().regex(/^[A-Z]{2,8}$/u),
  generalAnswers: z.array(answerSchema).max(maxAnswers).default([]),
  declinedDomains: z.array(domainSchema).max(domainIds.length).default([]),
  answers: z.array(answerSchema).max(maxAnswers),
  start: z.string().regex(/^[A-Z][A-Z_]{1,30}$/u).optional(),
}).strict();

export type PrediagnosticStepInput = z.input<typeof prediagnosticStepSchema>;

/** Client-facing name of a service designated by the prediagnostic. */
export type PrediagnosticServiceLabel = { code: string; name: string; library: string; libraryName: string };

export type PrediagnosticStepResponse =
  | { ok: true; evaluation: EvaluationResult; services: Record<string, PrediagnosticServiceLabel>; score: MaturityScore | null }
  | { ok: false; code: "RULES_UNAVAILABLE" | "RULES_CHANGED" | "INVALID_STATE" };

/** Catalogue library of each service code, as known by the public service projection. */
function serviceLabel(code: string, libraries: readonly string[], locale: Locale): PrediagnosticServiceLabel | null {
  for (const library of libraries) {
    const classification = canonicalizePublicNeedClassification({ libraryCode: library, serviceCode: code }, locale);
    if (classification?.serviceCode && classification.serviceName) {
      return { code, name: classification.serviceName, library: classification.libraryCode, libraryName: classification.libraryName };
    }
  }
  return null;
}

function referencedServices(evaluation: EvaluationResult): string[] {
  if (evaluation.kind !== "result") return [];
  return [...evaluation.needs.map((need) => need.service), ...evaluation.related.map((link) => link.service)];
}

type Evaluated =
  | { ok: true; locale: Locale; state: PrediagnosticState; evaluation: EvaluationResult }
  | { ok: false; code: "RULES_UNAVAILABLE" | "RULES_CHANGED" | "INVALID_STATE" };

/** Checks the visitor's state against the published rules and evaluates it with the engine. */
export function runPrediagnostic(rules: PrediagnosticRules | null, input: unknown): Evaluated {
  if (!rules) return { ok: false, code: "RULES_UNAVAILABLE" };
  const parsed = prediagnosticStepSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "INVALID_STATE" };
  const { locale, rulesVersion, ...rest } = parsed.data;
  if (rulesVersion !== rules.version) return { ok: false, code: "RULES_CHANGED" };
  if (!rules.sectors.some((sector) => sector.code === rest.sector) || !rules.sizes.some((size) => size.code === rest.size)) {
    return { ok: false, code: "INVALID_STATE" };
  }
  const state: PrediagnosticState = {
    domain: rest.domain,
    sector: rest.sector,
    size: rest.size,
    generalAnswers: rest.generalAnswers,
    declinedDomains: rest.declinedDomains,
    answers: rest.answers,
    ...(rest.start ? { start: rest.start } : {}),
  };
  try {
    return { ok: true, locale, state, evaluation: evaluatePrediagnostic(rules, state) };
  } catch (error) {
    if (error instanceof PrediagnosticInputError) return { ok: false, code: "INVALID_STATE" };
    throw error;
  }
}

/**
 * Runs one prediagnostic step on the server: the state sent by the visitor is checked, evaluated with
 * the published rules and the result is returned with the client-facing names of the designated services.
 */
export function evaluatePrediagnosticStep(rules: PrediagnosticRules | null, input: unknown): PrediagnosticStepResponse {
  const run = runPrediagnostic(rules, input);
  if (!run.ok || !rules) return { ok: false, code: run.ok ? "RULES_UNAVAILABLE" : run.code };
  const { locale, evaluation } = run;
  const libraries = rules.domains.flatMap((domain) => domain.libraries);
  const services: Record<string, PrediagnosticServiceLabel> = {};
  for (const code of referencedServices(evaluation)) {
    const preferred = evaluation.kind === "result" && evaluation.domain !== "general"
      ? rules.domains.find((domain) => domain.id === evaluation.domain)?.libraries ?? []
      : [];
    const label = serviceLabel(code, [...preferred, ...libraries], locale);
    if (label) services[code] = label;
  }
  return { ok: true, evaluation, services, score: evaluation.kind === "result" ? scorePrediagnostic(rules, run.state) : null };
}

export function isDomainId(value: unknown): value is DomainId {
  return typeof value === "string" && (domainIds as readonly string[]).includes(value);
}
