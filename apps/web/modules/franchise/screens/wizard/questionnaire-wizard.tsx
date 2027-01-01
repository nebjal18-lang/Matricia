"use client";

import Link from "@/modules/shared/ui/intent-link";
import { useActionState, useState } from "react";
import type { WizardPayload } from "@/modules/franchise/data/wizard/wizard-engine";
import { WizardShell } from "@/modules/franchise/ui/wizard/wizard-shell";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { submitQuestionnaireWizard, type QuestionnaireWizardState } from "./questionnaire-actions";

const ERRORS: Record<string, [string, string]> = {
  VALIDATION: ["Certaines valeurs sont invalides. Revenez aux étapes signalées.", "بعض القيم غير صالحة. عودوا إلى الخطوات المشار إليها."],
  INCOMPLETE: ["Des étapes sont encore incomplètes.", "ما زالت بعض الخطوات غير مكتملة."],
  NO_RELEASE: ["Votre bibliothèque n'a pas encore de version publiée : Matricia doit en publier une avant la création de questionnaires.", "لا توجد نسخة منشورة لمكتبتكم بعد: يجب أن تنشر Matricia نسخة قبل إنشاء الاستبيانات."],
  UNAUTHENTICATED: ["Votre session a expiré : reconnectez-vous.", "انتهت جلستكم: أعيدوا تسجيل الدخول."],
  FORBIDDEN: ["Votre mandat ne permet pas cette création.", "لا يسمح تفويضكم بهذا الإنشاء."],
  UNAVAILABLE: ["La création n'a pas abouti. Réessayez dans un instant.", "لم يكتمل الإنشاء. أعيدوا المحاولة بعد لحظة."],
};

export function QuestionnaireWizard({ locale, query, franchiseId, libraryId, catalogReleaseId, idempotencyKey: initialIdempotencyKey, draft }: {
  locale: Locale;
  query: string;
  franchiseId: string;
  libraryId: string;
  catalogReleaseId: string | null;
  idempotencyKey: string;
  draft: { id: string; stepIndex: number; payload: WizardPayload; rowVersion: number } | null;
}) {
  // FR-12: keep the first key across server re-renders so a retry stays idempotent.
  const [idempotencyKey] = useState(initialIdempotencyKey);
  const ar = locale === "ar";
  const t = (fr: string, arText: string) => (ar ? arText : fr);
  const [state, action, pending] = useActionState<QuestionnaireWizardState, FormData>(submitQuestionnaireWizard, { status: "idle" });

  if (state.status === "created") {
    const editor = `/${locale}/franchise/questionnaires/${encodeURIComponent(state.questionnaireId)}${query}`;
    return (
      <section className="client-card franchise-wizard" aria-live="polite">
        <h2>{t("Questionnaire créé", "تم إنشاء الاستبيان")}</h2>
        <p>{t("Il est enregistré en brouillon dans votre bibliothèque. Prochaine étape : ajouter ses questions et ses règles, puis le soumettre à Matricia.", "سُجِّل كمسودة في مكتبتكم. الخطوة التالية: إضافة أسئلته وقواعده ثم تقديمه إلى Matricia.")}</p>
        <ol className="franchise-wizard-next">
          <li>{t("Ajoutez les questions de chaque partie.", "أضيفوا أسئلة كل جزء.")}</li>
          <li>{t("Associez les règles qui produisent anomalies et recommandations.", "اربطوا القواعد التي تُنتج الملاحظات والتوصيات.")}</li>
          <li>{t("Soumettez le questionnaire depuis « Mes soumissions ».", "قدِّموا الاستبيان من «طلباتي المقدمة».")}</li>
        </ol>
        <Link href={editor} className="franchise-tool franchise-tool-primary">{t("Ajouter les questions", "إضافة الأسئلة")}</Link>
      </section>
    );
  }

  return (
    <WizardShell
      locale={locale}
      franchiseId={franchiseId}
      kind="QUESTIONNAIRE"
      draft={draft}
      submit={(payload, savedDraft) => (
        <form action={action} className="franchise-wizard-submit">
          <input type="hidden" name="uiLocale" value={locale} />
          <input type="hidden" name="libraryId" value={libraryId} />
          <input type="hidden" name="catalogReleaseId" value={catalogReleaseId ?? ""} />
          <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
          <input type="hidden" name="payload" value={JSON.stringify(payload)} />
          <input type="hidden" name="draftId" value={savedDraft?.id ?? ""} />
          <input type="hidden" name="rowVersion" value={savedDraft?.rowVersion ?? ""} />
          <button type="submit" className="franchise-tool franchise-tool-primary" disabled={pending}>
            {pending ? t("Création…", "جارٍ الإنشاء…") : t("Créer le questionnaire", "إنشاء الاستبيان")}
          </button>
          {state.status === "error" ? <p role="alert" className="franchise-dash-missing-line">{ERRORS[state.reason]![ar ? 1 : 0]}</p> : null}
        </form>
      )}
    />
  );
}
