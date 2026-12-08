import { questionnaireCodeFromTitle } from "./questionnaire-command";
import { evaluateWizard, type WizardPayload } from "./wizard-engine";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Translates a completed « Créer une règle » assistant into the rule payload of the
 * governed rule draft command: one Yes/No condition and one action whose metadata
 * follows the published rules (label, title and client text in FR and AR).
 */
export type RuleCommandContext = {
  locale: Locale;
  libraryId: string;
  franchiseId: string;
  idempotencyKey: string;
  codeSuffix: string;
};

export type RuleCommandResult =
  | { status: "ready"; fields: Record<string, string> }
  | { status: "blocked"; reason: "INCOMPLETE" };

/** Default priority of the expert rule form. */
export const RULE_DEFAULT_PRIORITY = 100;

export function buildRuleCommand(payload: WizardPayload, context: RuleCommandContext): RuleCommandResult {
  if (!evaluateWizard("RULE", payload, Number.MAX_SAFE_INTEGER, context.locale).canSubmit) return { status: "blocked", reason: "INCOMPLETE" };
  const text = (key: string) => (typeof payload[key] === "string" ? (payload[key] as string).trim() : "");
  const ruleKey = questionnaireCodeFromTitle(text("titleFr"), context.codeSuffix).replace(/^Q_/u, "R_");
  const outcome = text("outcome");
  const metadata = {
    label_fr: text("titleFr"), label_ar: text("titleAr"),
    title_fr: text("titleFr"), title_ar: text("titleAr"),
    client_text_fr: text("clientTextFr"), client_text_ar: text("clientTextAr"),
  };
  const action = outcome === "HUMAN_REVIEW"
    ? { type: "HUMAN_REVIEW", metadata }
    : { type: "ANOMALY", target: ruleKey, metadata: { ...metadata, blocking: false, severity: outcome === "ANOMALY_CRITICAL" ? "CRITICAL" : "WARNING" } };
  const rulePayload = {
    condition_ast: { group: "AND", conditions: [{ operator: "EQ", question_version_id: text("questionVersionId"), value: text("answer") === "yes" }] },
    actions: [action],
    dependency_graph: {},
    priority: RULE_DEFAULT_PRIORITY,
    sensitive: false,
  };
  return {
    status: "ready",
    fields: {
      locale: context.locale,
      organizationId: "",
      franchiseId: context.franchiseId,
      libraryId: context.libraryId,
      ruleId: "",
      versionId: "",
      ruleKey,
      identityRowVersion: "1",
      versionRowVersion: "1",
      idempotencyKey: context.idempotencyKey,
      payload: JSON.stringify(rulePayload),
      changeReason: "Création guidée par l'assistant franchisé",
    },
  };
}
