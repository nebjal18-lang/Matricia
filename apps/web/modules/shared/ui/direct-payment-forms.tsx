"use client";

import { useActionState, useId, useState } from "react";
import { Button } from "@/modules/shared/ui/button";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { allocateCommissionAction, declareDirectPaymentAction, decideDirectPaymentAction } from "@/modules/shared/lib/finance/direct-payment-actions";
import { directPaymentCopy, directPaymentIdle, formatMinor, minorToDecimal, paymentMethods, type DirectPaymentRow, type DirectPaymentState } from "@/modules/shared/lib/finance/direct-payment";

const field = "min-h-11 rounded-lg border px-2";

function Outcome({ state, locale }: { state: DirectPaymentState; locale: Locale }) {
  if (state.status === "idle") return null;
  const message = directPaymentCopy(locale).results[state.code] ?? directPaymentCopy(locale).results.ERROR;
  return state.status === "success"
    ? <p role="status" className="text-sm">{message}</p>
    : <p role="alert" className="text-sm" data-tone="danger">{message}</p>;
}

function PaymentFacts({ payment, locale }: { payment: DirectPaymentRow; locale: Locale }) {
  const c = directPaymentCopy(locale);
  return (
    <dl className="grid gap-1 text-sm sm:grid-cols-2">
      <div><dt>{c.client}</dt><dd>{payment.clientName}</dd></div>
      <div><dt>{c.provider}</dt><dd>{payment.providerName}</dd></div>
      <div><dt>{c.amount}</dt><dd dir="ltr">{formatMinor(payment.paidMinor, payment.currency, locale)}</dd></div>
      <div><dt>{c.paid}</dt><dd><time dateTime={payment.paidAt}>{payment.paidAt.slice(0, 10)}</time> · {c.methods[payment.method] ?? payment.method} · <span dir="ltr">{payment.reference}</span></dd></div>
    </dl>
  );
}

/** Client : déclaration d'un paiement fait directement au sous-traitant. */
export function DeclarePaymentForm({ locale, missionId, payments }: { locale: Locale; missionId: string; payments: DirectPaymentRow[] }) {
  const c = directPaymentCopy(locale);
  const [state, action, pending] = useActionState(declareDirectPaymentAction, directPaymentIdle);
  const [key] = useState(() => crypto.randomUUID());
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-4" data-testid="direct-payment-declare">
      <h2 id={`${id}-title`}>{c.declareTitle}</h2>
      <p>{c.declareIntro}</p>
      <form action={action} className="grid gap-3 rounded-xl border p-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="missionId" value={missionId} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <label htmlFor={`${id}-amount`} className="grid gap-1">{c.amount}
          <input id={`${id}-amount`} name="amount" required inputMode="decimal" pattern="\d{1,12}([.,]\d{1,2})?" dir="ltr" className={field} />
        </label>
        <label htmlFor={`${id}-date`} className="grid gap-1">{c.paidAt}
          <input id={`${id}-date`} name="paidAt" type="date" required dir="ltr" className={field} />
        </label>
        <label htmlFor={`${id}-method`} className="grid gap-1">{c.method}
          <select id={`${id}-method`} name="method" required className={field} defaultValue="BANK_TRANSFER">
            {paymentMethods.map((method) => <option key={method} value={method}>{c.methods[method]}</option>)}
          </select>
        </label>
        <label htmlFor={`${id}-reference`} className="grid gap-1">{c.reference}
          <input id={`${id}-reference`} name="reference" required minLength={3} maxLength={200} dir="ltr" className={field} />
        </label>
        <Button type="submit" disabled={pending}>{c.declare}</Button>
        <Outcome state={state} locale={locale} />
      </form>
      <h3>{c.history}</h3>
      {payments.length === 0 ? <p>{c.none}</p> : (
        <ul className="grid gap-3">
          {payments.map((payment) => (
            <li key={payment.id} className="rounded-xl border p-3">
              <PaymentFacts payment={payment} locale={locale} />
              <p role="status">{c.status[payment.decision]}{payment.decisionReason ? ` — ${payment.decisionReason}` : ""}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DecideRow({ payment, locale }: { payment: DirectPaymentRow; locale: Locale }) {
  const c = directPaymentCopy(locale);
  const [state, action, pending] = useActionState(decideDirectPaymentAction, directPaymentIdle);
  const [key] = useState(() => crypto.randomUUID());
  const id = useId();
  return (
    <li className="rounded-xl border p-3" data-testid="direct-payment-decide-row">
      <PaymentFacts payment={payment} locale={locale} />
      {payment.decision !== "DECLARED" ? <p role="status">{c.status[payment.decision]}{payment.decisionReason ? ` — ${payment.decisionReason}` : ""}</p> : (
        <form action={action} className="grid gap-3">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="paymentId" value={payment.id} />
          <input type="hidden" name="idempotencyKey" value={key} />
          <label htmlFor={`${id}-reason`} className="grid gap-1">{c.decisionReason}
            <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={2000} className="min-h-24 rounded-lg border p-2" />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" name="decision" value="confirm" disabled={pending}>{c.confirm}</Button>
            <Button type="submit" name="decision" value="dispute" variant="outline" disabled={pending}>{c.dispute}</Button>
          </div>
          <Outcome state={state} locale={locale} />
        </form>
      )}
    </li>
  );
}

/** Sous-traitant : confirmer ou contester les paiements déclarés par ses clients. */
export function DecidePaymentsPanel({ locale, payments }: { locale: Locale; payments: DirectPaymentRow[] }) {
  const c = directPaymentCopy(locale);
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-4" data-testid="direct-payment-decide">
      <h2 id={`${id}-title`}>{c.decideTitle}</h2>
      <p>{c.decideIntro}</p>
      {payments.length === 0 ? <p>{c.decideNone}</p> : <ul className="grid gap-3">{payments.map((payment) => <DecideRow key={payment.id} payment={payment} locale={locale} />)}</ul>}
    </section>
  );
}

export type AllocationCandidate = DirectPaymentRow & { suggestedFranchiseId: string | null };

function AllocateRow({ payment, locale }: { payment: AllocationCandidate; locale: Locale }) {
  const c = directPaymentCopy(locale);
  const [state, action, pending] = useActionState(allocateCommissionAction, directPaymentIdle);
  const [key] = useState(() => `alloc-${crypto.randomUUID()}`);
  const id = useId();
  return (
    <li className="rounded-xl border p-3" data-testid="direct-payment-allocate-row">
      <PaymentFacts payment={payment} locale={locale} />
      <form action={action} className="grid gap-3">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="paymentId" value={payment.id} />
        <input type="hidden" name="franchiseId" value={payment.suggestedFranchiseId ?? ""} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <label htmlFor={`${id}-price`} className="grid gap-1">{c.priceExTax}
          <input id={`${id}-price`} name="price" required inputMode="decimal" pattern="\d{1,12}([.,]\d{1,2})?" dir="ltr" defaultValue={minorToDecimal(payment.paidMinor)} className={field} />
        </label>
        <label htmlFor={`${id}-fees`} className="grid gap-1">{c.fees}
          <textarea id={`${id}-fees`} name="fees" dir="ltr" className="min-h-20 rounded-lg border p-2" />
        </label>
        <Button type="submit" disabled={pending}>{c.allocate}</Button>
        <Outcome state={state} locale={locale} />
      </form>
    </li>
  );
}

/** Finance : paiements confirmés en attente de répartition de la commission. */
export function AllocatePaymentsPanel({ locale, payments }: { locale: Locale; payments: AllocationCandidate[] }) {
  const c = directPaymentCopy(locale);
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-4" data-testid="direct-payment-allocate">
      <h2 id={`${id}-title`}>{c.allocateTitle}</h2>
      <p>{c.allocateIntro}</p>
      {payments.length === 0 ? <p>{c.allocateNone}</p> : <ul className="grid gap-3">{payments.map((payment) => <AllocateRow key={payment.id} payment={payment} locale={locale} />)}</ul>}
    </section>
  );
}
