"use client";

import { useActionState,useId } from "react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { formatMinor,type BillingDashboard } from "@/modules/provider/data/billing/model";
import { requestPaymentPlan,type BillingActionState } from "@/modules/provider/screens/facturation/actions";
import type { BillingMessages } from "@/modules/provider/screens/facturation/messages";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const idle: BillingActionState = { status: "idle" };

export function SchedulePlanForm({
  dashboard,
  locale,
  m,
  keyValue,
}: {
  dashboard: BillingDashboard;
  locale: Locale;
  m: BillingMessages;
  keyValue: string;
}) {
  const prefix = useId();
  const [state, action, pending] = useActionState(requestPaymentPlan, idle);
  const open = dashboard.invoices.filter((row) => row.outstandingMinor !== "0");
  const feedback = state.status === "success" ? m.success : state.status === "error" ? (state.reason === "VALIDATION" ? m.validation : state.reason === "FORBIDDEN" ? m.forbidden : state.reason === "CONFLICT" ? m.conflict : m.failed) : "";
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="organizationId" value={dashboard.organizationId} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
      <input type="hidden" name="currency" value="MAD" />
      <WorkspaceField id={`${prefix}-invoice`} label={m.invoice} wide>
        <select id={`${prefix}-invoice`} name="invoiceId" required defaultValue={open.length === 1 ? open[0]!.id : ""}>
          <option value="" disabled>{locale === "ar" ? "اختاروا" : "Choisir"}</option>
          {open.map((row) => <option key={row.id} value={row.id}>{row.number} · {formatMinor(row.outstandingMinor, row.currency, locale)}</option>)}
        </select>
      </WorkspaceField>
      <WorkspaceField id={`${prefix}-due1`} label={m.firstDue}><input id={`${prefix}-due1`} name="dueOn1" type="date" required /></WorkspaceField>
      <WorkspaceField id={`${prefix}-amount1`} label={m.firstAmount}><input id={`${prefix}-amount1`} name="amount1" inputMode="decimal" dir="ltr" required /></WorkspaceField>
      <WorkspaceField id={`${prefix}-due2`} label={m.secondDue}><input id={`${prefix}-due2`} name="dueOn2" type="date" required /></WorkspaceField>
      <WorkspaceField id={`${prefix}-amount2`} label={m.secondAmount}><input id={`${prefix}-amount2`} name="amount2" inputMode="decimal" dir="ltr" required /></WorkspaceField>
      <WorkspaceField id={`${prefix}-reason`} label={m.planReason} hint={locale === "ar" ? "10 أحرف على الأقل." : "10 caractères au minimum."} wide><textarea id={`${prefix}-reason`} name="reason" required minLength={10} maxLength={2000} rows={3} aria-describedby={`${prefix}-reason-hint`} /></WorkspaceField>
      <div className="ws-form__foot">
        <button type="submit" disabled={pending} className="client-cta">{pending ? m.pending : m.requestPlan}</button>
        <p role={state.status === "error" ? "alert" : "status"} aria-live="polite">{feedback}</p>
      </div>
    </form>
  );
}
