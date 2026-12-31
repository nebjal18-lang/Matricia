"use client";

import Link from "@/modules/shared/ui/intent-link";
import { useActionState, useState } from "react";
import type { WizardPayload } from "@/modules/franchise/data/wizard/wizard-engine";
import { WizardShell } from "@/modules/franchise/ui/wizard/wizard-shell";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { submitServiceWizard, type ServiceWizardState } from "./service-actions";

const ERRORS: Record<Exclude<ServiceWizardState, { status: "idle" | "created" }>["reason"], [string, string]> = {
  VALIDATION: ["Certaines valeurs sont invalides. Revenez aux étapes signalées.", "بعض القيم غير صالحة. عودوا إلى الخطوات المشار إليها."],
  INCOMPLETE: ["Des étapes sont encore incomplètes.", "ما زالت بعض الخطوات غير مكتملة."],
  UNAUTHENTICATED: ["Votre session a expiré : reconnectez-vous.", "انتهت جلستكم: أعيدوا تسجيل الدخول."],
  FORBIDDEN: ["Cette catégorie ou cette création n'est pas permise par votre mandat.", "هذه الفئة أو هذا الإنشاء غير مسموح به في تفويضكم."],
  MANDATE_REQUIRED: ["Choisissez d'abord le mandat concerné.", "اختاروا أولاً التفويض المعني."],
  CONFLICT: ["Un service avec ce nom existe déjà : modifiez le nom.", "توجد خدمة بهذا الاسم: عدِّلوا الاسم."],
  LOCKED: ["La bibliothèque est verrouillée pendant une validation : réessayez plus tard.", "المكتبة مقفلة أثناء مصادقة: أعيدوا المحاولة لاحقاً."],
  UNAVAILABLE: ["La création n'a pas abouti. Réessayez dans un instant.", "لم يكتمل الإنشاء. أعيدوا المحاولة بعد لحظة."],
};

export function ServiceWizard({ locale, query, franchiseId, libraryId, subcategories, idempotencyKey: initialIdempotencyKey, draft }: {
  locale: Locale;
  query: string;
  franchiseId: string;
  libraryId: string;
  subcategories: ReadonlyArray<{ value: string; label: string }>;
  idempotencyKey: string;
  draft: { id: string; stepIndex: number; payload: WizardPayload; rowVersion: number } | null;
}) {
  // FR-12: keep the first key across server re-renders so a retry stays idempotent.
  const [idempotencyKey] = useState(initialIdempotencyKey);
  const ar = locale === "ar";
  const t = (fr: string, arText: string) => (ar ? arText : fr);
  const [state, action, pending] = useActionState<ServiceWizardState, FormData>(submitServiceWizard, { status: "idle" });

  if (state.status === "created") {
    const editor = `/${locale}/franchise/services/${encodeURIComponent(state.serviceId)}${query}`;
    return (
      <section className="client-card franchise-wizard" aria-live="polite">
        <h2>{t("Service créé", "تم إنشاء الخدمة")}</h2>
        <p>{t("Il est enregistré en brouillon dans votre bibliothèque. Prochaine étape : lui associer un questionnaire, puis le soumettre à Matricia.", "سُجِّلت كمسودة في مكتبتكم. الخطوة التالية: ربطها باستبيان ثم تقديمها إلى Matricia.")}</p>
        <ol className="franchise-wizard-next">
          <li>{t("Associez le questionnaire qui prépare le diagnostic.", "اربطوا الاستبيان الذي يُعِدّ التشخيص.")}</li>
          <li>{t("Vérifiez les options (type, unité, devis) dans la fiche.", "راجعوا الخيارات (النوع، الوحدة، عرض السعر) في البطاقة.")}</li>
          <li>{t("Soumettez le service depuis « Mes soumissions ».", "قدِّموا الخدمة من «طلباتي المقدمة».")}</li>
        </ol>
        <Link href={editor} className="franchise-tool franchise-tool-primary">{t("Ouvrir la fiche du service", "فتح بطاقة الخدمة")}</Link>
      </section>
    );
  }

  return (
    <WizardShell
      locale={locale}
      franchiseId={franchiseId}
      kind="SERVICE"
      draft={draft}
      options={{ subcategoryId: subcategories }}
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
            {pending ? t("Création…", "جارٍ الإنشاء…") : t("Créer le service", "إنشاء الخدمة")}
          </button>
          {state.status === "error" ? <p role="alert" className="franchise-dash-missing-line">{ERRORS[state.reason][ar ? 1 : 0]}</p> : null}
        </form>
      )}
    />
  );
}
