import { evaluateWizard, type WizardPayload } from "./wizard-engine";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Translates a completed « Créer un questionnaire » assistant into the fields of the
 * existing governed catalogue command. Technical identifiers (code, section key,
 * engine and policy versions) are derived here and never asked of the franchisee.
 */

/** Same defaults as the expert questionnaire builder. */
export const QUESTIONNAIRE_ENGINE_VERSION = "1.0.0";
export const QUESTIONNAIRE_POLICY_VERSION = "P06-1";

export function questionnaireCodeFromTitle(title: string, suffix: string): string {
  const ascii = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/gu, "_")
    .replace(/^_+|_+$/gu, "")
    .slice(0, 60);
  const cleanSuffix = suffix.toUpperCase().replace(/[^A-Z0-9]/gu, "").slice(0, 12) || "0";
  return `Q_${ascii || "QUESTIONNAIRE"}_${cleanSuffix}`;
}

export type QuestionnaireCommandContext = {
  locale: Locale;
  libraryId: string;
  catalogReleaseId: string | null;
  idempotencyKey: string;
  correlationId: string;
  codeSuffix: string;
};

export type QuestionnaireCommandResult =
  | { status: "ready"; fields: Record<string, string> }
  | { status: "blocked"; reason: "INCOMPLETE" | "NO_RELEASE" };

export function buildQuestionnaireCommand(payload: WizardPayload, context: QuestionnaireCommandContext): QuestionnaireCommandResult {
  const evaluation = evaluateWizard("QUESTIONNAIRE", payload, Number.MAX_SAFE_INTEGER, context.locale);
  if (!evaluation.canSubmit) return { status: "blocked", reason: "INCOMPLETE" };
  if (!context.catalogReleaseId) return { status: "blocked", reason: "NO_RELEASE" };
  const text = (key: string) => (typeof payload[key] === "string" ? (payload[key] as string).trim() : "");
  return {
    status: "ready",
    fields: {
      locale: context.locale,
      confirmed: "yes",
      idempotencyKey: context.idempotencyKey,
      correlationId: context.correlationId,
      libraryId: context.libraryId,
      catalogReleaseId: context.catalogReleaseId,
      code: questionnaireCodeFromTitle(text("titleFr"), context.codeSuffix),
      titleFr: text("titleFr"),
      titleAr: text("titleAr"),
      descriptionFr: text("descriptionFr"),
      descriptionAr: text("descriptionAr"),
      audience: "CLIENT",
      engineVersion: QUESTIONNAIRE_ENGINE_VERSION,
      policyVersion: QUESTIONNAIRE_POLICY_VERSION,
      sensitive: text("sensitive") === "yes" ? "yes" : "no",
      sectionKey: "S1",
      sectionLabelFr: text("sectionLabelFr"),
      sectionLabelAr: text("sectionLabelAr"),
      sectionHelpFr: "",
      sectionHelpAr: "",
      changeReason: "Création guidée par l'assistant franchisé",
    },
  };
}
