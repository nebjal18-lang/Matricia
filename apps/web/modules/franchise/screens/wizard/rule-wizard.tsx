"use client";

import Link from "@/modules/shared/ui/intent-link";
import { useActionState, useState } from "react";
import type { WizardPayload } from "@/modules/franchise/data/wizard/wizard-engine";
import { WizardShell } from "@/modules/franchise/ui/wizard/wizard-shell";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { submitRuleWizard, type RuleWizardState } from "./rule-actions";

const ERRORS: Record<Exclude<RuleWizardState, { status: "idle" | "created" }>["reason"], [string, string]> = {
  VALIDATION: ["Certaines valeurs sont invalides. Revenez aux étapes signalées.", "بعض القيم غير صالحة. عودوا إلى الخطوات المشار إليها."],
  INCOMPLETE: ["Des étapes sont encore incomplètes.", "ما زالت بعض الخطوات غير مكتملة."],
  UNAUTHENTICATED: ["Votre session a expiré : reconnectez-vous.", "انتهت جلستكم: أعيدوا تسجيل الدخول."],
  FORBIDDEN: ["Cette question ou cette création n'est pas permise par votre mandat.", "هذا السؤال أو هذا الإنشاء غير مسموح به في تفويضكم."],
  NO_MANDATE: ["Aucun mandat actif ne vous permet de créer une règle.", "لا يوجد تفويض نشط يسمح لكم بإنشاء قاعدة."],
  MANDATE_REQUIRED: ["Choisissez d'abord le mandat concerné.", "اختاروا أولاً التفويض المعني."],
  CONFLICT: ["Une règle avec ce titre existe déjà : modifiez le titre.", "توجد قاعدة بهذا العنوان: عدِّلوا العنوان."],
  LOCKED: ["La bibliothèque est verrouillée pendant une validation : réessayez plus tard.", "المكتبة مقفلة أثناء مصادقة: أعيدوا المحاولة لاحقاً."],
  UNAVAILABLE: ["La création n'a pas abouti. Réessayez dans un instant.", "لم يكتمل الإنشاء. أعيدوا المحاولة بعد لحظة."],
};

export function RuleWizard({ locale, query, franchiseId, libraryId, questions, idempotencyKey: initialIdempotencyKey, draft }: {
  locale: Locale;
  query: string;
  franchiseId: string;
  libraryId: string;
  questions: ReadonlyArray<{ value: string; label: string }>;
  idempotencyKey: string;
  draft: { id: string; stepIndex: number; payload: WizardPayload; rowVersion: number } | null;
}) {
  // FR-12: keep the first key across server re-renders so a retry stays idempotent.
  const [idempotencyKey] = useState(initialIdempotencyKey);
  const ar = locale === "ar";
  const t = (fr: string, arText: string) => (ar ? arText : fr);
  const [state, action, pending] = useActionState<RuleWizardState, FormData>(submitRuleWizard, { status: "idle" });

  if (state.status === "created") {
    const editor = `/${locale}/franchise/regles${query}${query ? "&" : "?"}ruleId=${encodeURIComponent(state.ruleId)}`;
    return (
      <section className="client-card franchise-wizard" aria-live="polite">
        <h2>{t("Règle créée", "تم إنشاء القاعدة")}</h2>
        <p>{t("Elle est enregistrée en brouillon. Prochaine étape : l'ajouter à un questionnaire, puis la soumettre à Matricia.", "سُجِّلت كمسودة. الخطوة التالية: إضافتها إلى استبيان ثم تقديمها إلى Matricia.")}</p>
        <ol className="franchise-wizard-next">
          <li>{t("Ajoutez la règle au questionnaire qui pose la question.", "أضيفوا القاعدة إلى الاستبيان الذي يطرح السؤال.")}</li>
          <li>{t("Testez-la dans l'aperçu du questionnaire.", "جرِّبوها في معاينة الاستبيان.")}</li>
          <li>{t("Soumettez la règle depuis « Mes soumissions ».", "قدِّموا القاعدة من «طلباتي المقدمة».")}</li>
        </ol>
        <Link href={editor} className="franchise-tool franchise-tool-primary">{t("Ouvrir la règle", "فتح القاعدة")}</Link>
      </section>
    );
  }

  return (
    <WizardShell
      locale={locale}
      franchiseId={franchiseId}
      kind="RULE"
      draft={draft}
      options={{ questionVersionId: questions }}
      submit={(payload, savedDraft) => (
        <form action={action} className="franchise-wizard-submit">
          <input type="hidden" name="uiLocale" value={locale} />
          <input type="hidden" name="libraryId" value={libraryId} />
          <input type="hidden" name="franchiseId" value={franchiseId} />
          <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
          <input type="hidden" name="payload" value={JSON.stringify(payload)} />
          <input type="hidden" name="draftId" value={savedDraft?.id ?? ""} />
          <input type="hidden" name="rowVersion" value={savedDraft?.rowVersion ?? ""} />
          <button type="submit" className="franchise-tool franchise-tool-primary" disabled={pending}>
            {pending ? t("Création…", "جارٍ الإنشاء…") : t("Créer la règle", "إنشاء القاعدة")}
          </button>
          {state.status === "error" ? <p role="alert" className="franchise-dash-missing-line">{ERRORS[state.reason][ar ? 1 : 0]}</p> : null}
        </form>
      )}
    />
  );
}
