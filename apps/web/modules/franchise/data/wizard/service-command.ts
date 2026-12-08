import { questionnaireCodeFromTitle } from "./questionnaire-command";
import { evaluateWizard, type WizardPayload } from "./wizard-engine";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Translates a completed « Créer un service » assistant into the fields of the governed
 * service creation command. The technical code is derived from the French name; the
 * other service options keep the defaults of the expert form.
 */
export type ServiceCommandContext = {
  locale: Locale;
  libraryId: string;
  franchiseId: string;
  idempotencyKey: string;
  correlationId: string;
  codeSuffix: string;
  /** Subcategories offered on screen; the governed command re-checks the mandate on the server. */
  subcategoryIds?: ReadonlySet<string> | undefined;
};

export type ServiceCommandResult =
  | { status: "ready"; fields: Record<string, string> }
  | { status: "blocked"; reason: "INCOMPLETE" | "VALIDATION" };

export function buildServiceCommand(payload: WizardPayload, context: ServiceCommandContext): ServiceCommandResult {
  if (!evaluateWizard("SERVICE", payload, Number.MAX_SAFE_INTEGER, context.locale).canSubmit) return { status: "blocked", reason: "INCOMPLETE" };
  const text = (key: string) => (typeof payload[key] === "string" ? (payload[key] as string).trim() : "");
  if (context.subcategoryIds && !context.subcategoryIds.has(text("subcategoryId"))) return { status: "blocked", reason: "VALIDATION" };
  return {
    status: "ready",
    fields: {
      locale: context.locale,
      confirmed: "yes",
      idempotencyKey: context.idempotencyKey,
      correlationId: context.correlationId,
      libraryId: context.libraryId,
      franchiseId: context.franchiseId,
      subcategoryId: text("subcategoryId"),
      code: questionnaireCodeFromTitle(text("nameFr"), context.codeSuffix).replace(/^Q_/u, "S_"),
      nameFr: text("nameFr"),
      nameAr: text("nameAr"),
      descriptionFr: text("descriptionFr"),
      descriptionAr: text("descriptionAr"),
      deliverablesFr: text("deliverablesFr"),
      deliverablesAr: text("deliverablesAr"),
      changeReason: "Création guidée par l'assistant franchisé",
    },
  };
}
