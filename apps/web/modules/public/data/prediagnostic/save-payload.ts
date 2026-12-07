import { createHash } from "node:crypto";
import type { PrediagnosticRules } from "@matricia/prediagnostic-engine";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { runPrediagnostic } from "./evaluate";

/** Arguments of `save_prediagnostic_intake_v3`, built from the server-side evaluation, never from the browser. */
export type PrediagnosticSavePayload = {
  locale: Locale;
  rulesVersion: number;
  state: Record<string, unknown>;
  needs: { service: string; level: "NET" | "PROBABLE"; urgent: boolean; related_to?: string }[];
  result: { related: string[]; to_verify: string[]; other_domains: string[] };
};

/**
 * Re-evaluates the visitor's answers with the published rules and builds what the database stores.
 * Only a finished prediagnostic (a result, not a pending question) can be saved.
 */
export function buildPrediagnosticSavePayload(rules: PrediagnosticRules | null, input: unknown):
  | { ok: true; payload: PrediagnosticSavePayload }
  | { ok: false; code: "RULES_UNAVAILABLE" | "RULES_CHANGED" | "INVALID_STATE" | "NOT_FINISHED" } {
  const run = runPrediagnostic(rules, input);
  if (!run.ok || !rules) return { ok: false, code: run.ok ? "RULES_UNAVAILABLE" : run.code };
  const { state, evaluation } = run;
  if (evaluation.kind !== "result") return { ok: false, code: "NOT_FINISHED" };
  const generalAnswers = state.generalAnswers ?? [];
  if (state.answers.length + generalAnswers.length === 0) return { ok: false, code: "NOT_FINISHED" };
  return {
    ok: true,
    payload: {
      locale: run.locale,
      rulesVersion: rules.version,
      state: {
        domain: state.domain,
        sector: state.sector,
        size: state.size,
        answers: state.answers.map(({ question, option }) => ({ question, option })),
        general_answers: generalAnswers.map(({ question, option }) => ({ question, option })),
        declined_domains: [...(state.declinedDomains ?? [])],
        ...(state.start ? { start: state.start } : {}),
      },
      needs: evaluation.needs.slice(0, 3).map((need) => ({
        service: need.service,
        level: need.level,
        urgent: need.urgent,
        ...(need.relatedTo ? { related_to: need.relatedTo } : {}),
      })),
      result: {
        related: [...new Set(evaluation.related.map((link) => link.service))].slice(0, 10),
        to_verify: evaluation.toVerify.map((entry) => entry.question).slice(0, 20),
        other_domains: evaluation.otherDomains.map((entry) => entry.domain),
      },
    },
  };
}

/** Same organization and same answers give the same key, so a double click saves once. */
export function prediagnosticIdempotencyKey(organizationId: string, payload: PrediagnosticSavePayload): string {
  return createHash("sha256").update(`${organizationId}:v3:${payload.rulesVersion}:${JSON.stringify(payload.state)}`).digest("hex");
}
