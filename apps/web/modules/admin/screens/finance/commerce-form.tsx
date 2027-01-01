"use client";

import { useActionState,type ReactNode } from "react";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { commerceIdle,type CommerceActionState } from "./commerce-state";
import type { CommerceMessages } from "./commerce-messages";

export type CommerceAction = (state: CommerceActionState, form: FormData) => Promise<CommerceActionState>;

/** One command of the Boxes and credits screens: hidden context, fields, one button, one answer. */
export function CommerceForm({ action, keyValue, locale, auditOrganizationId, m, submit, extra, disabled, soft, children }: {
  action: CommerceAction; keyValue: string; locale: Locale; auditOrganizationId: string; m: CommerceMessages; submit: string;
  extra?: Record<string, string> | undefined; disabled?: boolean | undefined; soft?: boolean | undefined; children?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, commerceIdle);
  return (
    <form action={formAction} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
      <input type="hidden" name="auditOrganizationId" value={auditOrganizationId} />
      {extra ? Object.entries(extra).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />) : null}
      {children}
      <div className="ws-form__foot">
        <button type="submit" className={soft ? "admin-soft-cta" : "admin-primary-cta"} disabled={pending || disabled}>{pending ? m.processing : submit}</button>
        <CommerceFeedback state={state} m={m} locale={locale} />
      </div>
    </form>
  );
}

export function CommerceFeedback({ state, m, locale }: { state: CommerceActionState; m: CommerceMessages; locale: Locale }) {
  if (state.status === "idle") return null;
  if (state.status === "error") return <p role="alert" className="text-destructive">{m.errors[state.reason]}</p>;
  if (state.outcome === "MANUAL_CREDIT_GRANT_REQUESTED") {
    return <p role="status">{locale === "ar" ? "سُجّل الطلب. يراجعه شخص مالي آخر قبل إضافة الأرصدة." : "Demande enregistrée. Une autre personne de la finance la relit avant l’ajout des crédits."}</p>;
  }
  return <p role="status">{m.success} {localizeStatus(state.outcome, locale)}</p>;
}
