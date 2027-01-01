"use client";

import { useActionState,useId,useState } from "react";
import { reviewComplianceDocument } from "@/modules/admin/screens/clients/actions";
import type { DocumentReviewState } from "@/modules/admin/screens/clients/actions";
import type { ClientIdentityContext } from "@/modules/admin/screens/client-identity/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";

const texts = {
  fr: {
    summary: "Vérifier ce document",
    decision: "Votre avis",
    choices: { VERIFIED: "Conforme", REJECTED: "À refuser", QUARANTINED: "Fichier suspect, à isoler" },
    reason: "Message au client",
    reasonHint: "Obligatoire pour refuser : dites ce qu’il doit corriger.",
    note: "Note interne (facultative)",
    submit: "Enregistrer mon avis",
    pending: "Enregistrement…",
    success: "Avis enregistré.",
    errors: {
      VALIDATION: "Choisissez un avis. Pour refuser, écrivez un message au client.",
      UNAUTHENTICATED: "Votre session a expiré. Reconnectez-vous.",
      MFA_REQUIRED: "Activez la double authentification avant de vérifier un document.",
      FORBIDDEN: "Votre rôle ne permet pas de vérifier un document.",
      CONFLICT: "Ce document a changé. Rechargez la page, puis relisez-le.",
      FAILED: "L’avis n’a pas été enregistré. Réessayez.",
    },
  },
  ar: {
    summary: "التحقق من هذه الوثيقة",
    decision: "رأيكم",
    choices: { VERIFIED: "مطابقة", REJECTED: "للرفض", QUARANTINED: "ملف مشبوه يجب عزله" },
    reason: "رسالة إلى العميل",
    reasonHint: "إلزامية عند الرفض: اذكروا ما يجب تصحيحه.",
    note: "ملاحظة داخلية (اختيارية)",
    submit: "تسجيل رأيي",
    pending: "جارٍ التسجيل…",
    success: "تم تسجيل الرأي.",
    errors: {
      VALIDATION: "اختاروا رأيا. عند الرفض اكتبوا رسالة إلى العميل.",
      UNAUTHENTICATED: "انتهت الجلسة. سجلوا الدخول من جديد.",
      MFA_REQUIRED: "فعلوا التحقق بخطوتين قبل التحقق من وثيقة.",
      FORBIDDEN: "دوركم لا يسمح بالتحقق من وثيقة.",
      CONFLICT: "تغيرت هذه الوثيقة. أعيدوا تحميل الصفحة ثم اقرؤوها من جديد.",
      FAILED: "لم يُسجل الرأي. أعيدوا المحاولة.",
    },
  },
} as const;

const choices = ["VERIFIED", "REJECTED", "QUARANTINED"] as const;
const idle: DocumentReviewState = { status: "idle" };

/** The opinion covers exactly the file shown on this page: its fingerprint travels with the form. */
export function DocumentReviewForm({ document, locale, idempotencyKey }: { document: ClientIdentityContext["identity_snapshot"]["documents"][number]; locale: Locale; idempotencyKey: string }) {
  const t = texts[locale];
  const id = useId();
  const [state, action, pending] = useActionState(reviewComplianceDocument, idle);
  const [choice, setChoice] = useState<(typeof choices)[number] | null>(null);
  if (state.status === "success") return <p className="client-access-note" role="status">{t.success}</p>;
  return (
    <details className="ws-more">
      <summary>{t.summary}</summary>
      <form action={action} className="ws-form">
        <input type="hidden" name="documentId" value={document.id} />
        <input type="hidden" name="verifiedSha256" value={document.sha256} />
        <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
        <input type="hidden" name="locale" value={locale} />
        <fieldset className="ws-form__wide">
          <legend>{t.decision}</legend>
          <div className="ws-check-grid">
            {choices.map((value) => (
              <label key={value} className="ws-check">
                <input type="radio" name="decision" value={value} required checked={choice === value} onChange={() => setChoice(value)} />
                <span>{t.choices[value]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <WorkspaceField id={`${id}-reason`} label={t.reason} hint={t.reasonHint} wide>
          <textarea id={`${id}-reason`} name="publicReason" rows={3} minLength={3} maxLength={1000} required={choice === "REJECTED"} />
        </WorkspaceField>
        <WorkspaceField id={`${id}-note`} label={t.note} wide>
          <input id={`${id}-note`} name="internalReason" minLength={3} maxLength={2000} />
        </WorkspaceField>
        <div className="ws-form__foot">
          <button type="submit" className="admin-primary-cta" disabled={pending}>
            {pending ? t.pending : t.submit}
          </button>
        </div>
        <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className="ws-form__status">
          {state.status === "error" ? t.errors[state.reason] : ""}
        </p>
      </form>
    </details>
  );
}
