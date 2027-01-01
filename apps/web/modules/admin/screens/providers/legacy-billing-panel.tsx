"use client";
import { Landmark } from "lucide-react";
import { useActionState,useId } from "react";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { adoptLegacyBillingSource,type LegacyBillingState } from "./legacy-billing-actions";
const kinds = { invoice: ["Facture", "فاتورة"], statement: ["Relevé", "كشف"], credit_note: ["Avoir", "إشعار دائن"] } as const;
export function LegacyBillingAdoptionPanel({ sources, locale }: { sources: Array<{ id: string; kind: "invoice" | "statement" | "credit_note"; label: string }>; locale: Locale }) {
  const [state, action, pending] = useActionState(adoptLegacyBillingSource, { status: "idle" } as LegacyBillingState);
  const id = useId(),
    ar = locale === "ar";
  return (
    <WorkspaceDisclosure Icon={Landmark} tone="peach" title={ar ? "مراجعة سياسة الوثائق المالية القديمة" : "Revue fiscale des documents antérieurs"}>
      <form action={action} className="ws-form">
        <p className="client-access-note ws-form__wide">
          {ar
            ? "مراجع مختلف عن منشئ الوثيقة. يلزم سجل مصدر معتمد، ولا يعاد ترقيم أي فاتورة قديمة."
            : "Examinateur distinct du créateur et politique émetteur approuvée. La facture historique conserve son numéro."}
        </p>
        <input type="hidden" name="locale" value={locale} />
        <div className="ws-field">
          <label htmlFor={`${id}-source`}>{ar ? "الوثيقة" : "Document"}</label>
          <select id={`${id}-source`} name="source" required defaultValue="">
            <option value="" disabled>
              —
            </option>
            {sources.map((s) => (
              <option key={`${s.kind}:${s.id}`} value={`${s.kind}:${s.id}`}>
                {kinds[s.kind][ar ? 1 : 0]} · {s.label}
              </option>
            ))}
          </select>
        </div>
        <div className="ws-field ws-form__wide">
          <label htmlFor={`${id}-reason`}>{ar ? "التعليل ومرجع المراجعة" : "Motif et référence de revue"}</label>
          <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={2000} />
        </div>
        <div className="ws-form__foot">
          <button type="submit" className="admin-primary-cta" disabled={pending || !sources.length}>
            {ar ? "تطبيق السياسة المعتمدة" : "Appliquer la politique approuvée"}
          </button>
        </div>
        <p role={state.status === "error" ? "alert" : "status"} aria-live="polite">
          {state.status === "success"
            ? ar
              ? "اعتمدت السياسة للوثيقة المحددة."
              : "Politique adoptée pour le document sélectionné."
            : state.status === "error"
              ? state.reason === "BILLING_ORIGINAL_INVOICE_POLICY_REQUIRED"
                ? ar
                  ? "يجب مراجعة سياسة الفاتورة الأصلية أولاً."
                  : "Revoir d’abord la politique de la facture d’origine."
                : state.reason === "BILLING_POLICY_REQUIRED"
                  ? ar
                    ? "سياسة مصدر معتمدة مطلوبة؛ الإصدار معلق."
                    : "Politique émetteur approuvée requise ; édition en attente."
                  : state.reason === "LEGACY_INVOICE_NUMBERING_REVIEW_REQUIRED"
                    ? ar
                      ? "الترقيم القديم يحتاج مراجعة. لم يطبق تغيير."
                      : "Numérotation historique à examiner. Aucun changement appliqué."
                    : ar
                      ? "المراجعة مرفوضة أو غير متاحة."
                      : "Revue refusée ou indisponible."
              : ""}
        </p>
      </form>
    </WorkspaceDisclosure>
  );
}
