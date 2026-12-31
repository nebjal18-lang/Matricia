"use client";
import { useActionState,useId,useState } from "react";
import type { AdminProvider } from "@/modules/admin/data/providers/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { decideRestriction,type AdminProviderActionState } from "./actions";

const idle: AdminProviderActionState = { status: "idle" };

const copy = {
  fr: {
    summary: "Restreindre ou lever une restriction",
    lead: "Décision humaine, motivée et appuyée par au moins une preuve. Elle est journalisée. La levée n’est jamais automatique.",
    action: "Décision",
    imposed: "Imposer la restriction",
    lifted: "Lever la restriction",
    type: "Type de restriction",
    types: {
      FINANCIAL: "Financière (impayé)",
      QUALITY: "Qualité",
      COMPLIANCE: "Conformité (dossier incomplet)",
      SUSPENSION: "Suspension",
      TERMINATION_REVIEW: "Revue de fin de relation",
    },
    reason: "Motif",
    evidence: "Preuves (une référence par ligne)",
    evidenceHint: "Exemple : référence de facture, numéro de dossier, identifiant de document.",
    rule: "Version de la règle appliquée",
    submit: "Enregistrer la décision",
    processing: "Enregistrement…",
    saved: "Décision enregistrée.",
    validation: "Vérifiez le motif, au moins une preuve et la version de règle.",
    forbidden: "Cette décision est réservée aux rôles de conformité et d’administration, avec authentification renforcée.",
    failed: "La décision n’a pas pu être enregistrée. Réessayez.",
  },
  ar: {
    summary: "فرض قيد أو رفعه",
    lead: "قرار بشري معلّل ومدعوم بدليل واحد على الأقل. يُسجَّل في سجل التدقيق. لا يتم رفع القيد آليا أبدا.",
    action: "القرار",
    imposed: "فرض القيد",
    lifted: "رفع القيد",
    type: "نوع القيد",
    types: { FINANCIAL: "مالي (مبلغ غير مسدد)", QUALITY: "الجودة", COMPLIANCE: "الامتثال (ملف ناقص)", SUSPENSION: "إيقاف", TERMINATION_REVIEW: "مراجعة إنهاء العلاقة" },
    reason: "السبب",
    evidence: "الأدلة (مرجع واحد في كل سطر)",
    evidenceHint: "مثال: مرجع فاتورة أو رقم ملف أو معرّف وثيقة.",
    rule: "نسخة القاعدة المطبّقة",
    submit: "تسجيل القرار",
    processing: "جارٍ التسجيل…",
    saved: "تم تسجيل القرار.",
    validation: "تحققوا من السبب ودليل واحد على الأقل ونسخة القاعدة.",
    forbidden: "هذا القرار مخصص لأدوار الامتثال والإدارة مع مصادقة معززة.",
    failed: "تعذر تسجيل القرار. أعيدوا المحاولة.",
  },
} as const;

export function RestrictionCard({ provider, locale, keyValue }: { provider: AdminProvider; locale: Locale; keyValue: string }) {
  const c = copy[locale === "ar" ? "ar" : "fr"];
  const prefix = useId();
  const [key, setKey] = useState(keyValue);
  const [state, action, pending] = useActionState(async (previous: AdminProviderActionState, data: FormData): Promise<AdminProviderActionState> => {
    let result: AdminProviderActionState;
    try {
      result = await decideRestriction(previous, data);
    } catch {
      return { status: "error", reason: "FAILED" };
    }
    if (result.status === "success") setKey(crypto.randomUUID());
    return result;
  }, idle);
  const message =
    state.status === "success"
      ? c.saved
      : state.status === "error"
        ? state.reason === "VALIDATION"
          ? c.validation
          : state.reason === "FORBIDDEN" || state.reason === "MFA_REQUIRED" || state.reason === "UNAUTHENTICATED"
            ? c.forbidden
            : c.failed
        : "";
  return (
    <details className="ws-more">
      <summary>{c.summary}</summary>
      <form action={action} className="ws-form">
        <p className="client-access-note ws-form__wide">{c.lead}</p>
        <input type="hidden" name="organizationId" value={provider.organizationId} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <div className="ws-field">
          <label htmlFor={`${prefix}-action`}>{c.action}</label>
          <select id={`${prefix}-action`} name="action" required defaultValue="LIFTED">
            <option value="LIFTED">{c.lifted}</option>
            <option value="IMPOSED">{c.imposed}</option>
          </select>
        </div>
        <div className="ws-field">
          <label htmlFor={`${prefix}-type`}>{c.type}</label>
          <select id={`${prefix}-type`} name="restrictionType" required defaultValue="COMPLIANCE">
            {(Object.keys(c.types) as Array<keyof typeof c.types>).map((type) => (
              <option key={type} value={type}>
                {c.types[type]}
              </option>
            ))}
          </select>
        </div>
        <div className="ws-field">
          <label htmlFor={`${prefix}-rule`}>{c.rule}</label>
          <input id={`${prefix}-rule`} name="ruleVersion" required minLength={3} maxLength={80} defaultValue="RESTRICTION-REVIEW-1" dir="ltr" />
        </div>
        <div className="ws-field ws-form__wide">
          <label htmlFor={`${prefix}-reason`}>{c.reason}</label>
          <textarea id={`${prefix}-reason`} name="reason" required minLength={3} maxLength={2000} />
        </div>
        <div className="ws-field ws-form__wide">
          <label htmlFor={`${prefix}-evidence`}>{c.evidence}</label>
          <textarea id={`${prefix}-evidence`} name="evidenceRefs" required minLength={3} maxLength={4000} aria-describedby={`${prefix}-evidence-hint`} dir="ltr" />
          <small id={`${prefix}-evidence-hint`}>{c.evidenceHint}</small>
        </div>
        <div className="ws-form__wide">
          <button type="submit" className="admin-primary-cta" disabled={pending}>
            {pending ? c.processing : c.submit}
          </button>
          <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className="ws-form__status">
            {message}
          </p>
        </div>
      </form>
    </details>
  );
}
