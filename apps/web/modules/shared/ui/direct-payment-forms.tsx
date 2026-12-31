"use client";

import { PagedList } from "@/modules/shared/ui/paged-rows";
import { useActionState,useId,useState } from "react";
import { Banknote,CircleCheck,HandCoins,PieChart } from "lucide-react";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { allocateCommissionAction,declareDirectPaymentAction,decideDirectPaymentAction,recordCommissionReceiptAction } from "@/modules/shared/lib/finance/direct-payment-actions";
import { casablancaDayKey,formatDateCasablanca } from "@/modules/shared/lib/format/display";
import { directPaymentCopy,directPaymentIdle,formatMinor,minorToDecimal,paymentMethods,type CommissionReceivable,type DirectPaymentRow,type DirectPaymentState } from "@/modules/shared/lib/finance/direct-payment";

function Outcome({ state, locale }: { state: DirectPaymentState; locale: Locale }) {
  if (state.status === "idle") return null;
  const message = directPaymentCopy(locale).results[state.code] ?? directPaymentCopy(locale).results.ERROR;
  return state.status === "success"
    ? <p role="status" className="client-access-note ws-form__wide">{message}</p>
    : <p role="alert" className="client-access-note ws-form__wide" data-tone="danger">{message}</p>;
}

function PaymentFacts({ payment, locale }: { payment: DirectPaymentRow; locale: Locale }) {
  const c = directPaymentCopy(locale);
  return (
    <dl className="ws-lines">
      <div><dt>{c.client}</dt><dd>{payment.clientName}</dd></div>
      <div><dt>{c.provider}</dt><dd>{payment.providerName}</dd></div>
      <div><dt>{c.amount}</dt><dd dir="ltr">{formatMinor(payment.paidMinor, payment.currency, locale)}</dd></div>
      <div><dt>{c.paid}</dt><dd><time dateTime={payment.paidAt}>{formatDateCasablanca(payment.paidAt, locale)}</time> · {c.methods[payment.method] ?? payment.method} · <span dir="ltr">{payment.reference}</span></dd></div>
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
    <section aria-labelledby={`${id}-title`} className="client-card" data-testid="direct-payment-declare">
      <WorkspaceHeading id={`${id}-title`} Icon={Banknote} tone="mint" title={c.declareTitle} detail={c.declareIntro} />
      <form action={action} className="ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="missionId" value={missionId} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <label className="ws-field" htmlFor={`${id}-amount`}>{c.amount}
          <input id={`${id}-amount`} name="amount" required inputMode="decimal" pattern="\d{1,12}([.,]\d{1,2})?" dir="ltr" />
        </label>
        <label className="ws-field" htmlFor={`${id}-date`}>{c.paidAt}
          <input id={`${id}-date`} name="paidAt" type="date" required dir="ltr" />
        </label>
        <label className="ws-field" htmlFor={`${id}-method`}>{c.method}
          <select id={`${id}-method`} name="method" required defaultValue="BANK_TRANSFER">
            {paymentMethods.map((method) => <option key={method} value={method}>{c.methods[method]}</option>)}
          </select>
        </label>
        <label className="ws-field" htmlFor={`${id}-reference`}>{c.reference}
          <input id={`${id}-reference`} name="reference" required minLength={3} maxLength={200} dir="ltr" />
        </label>
        <div className="ws-actions ws-form__wide"><button type="submit" className="client-cta" disabled={pending}>{c.declare}</button></div>
        <Outcome state={state} locale={locale} />
      </form>
      <h3>{c.history}</h3>
      {payments.length === 0 ? <p>{c.none}</p> : (
        <ul className="ws-cards" data-wide="true">
          {payments.map((payment) => (
            <li key={payment.id}>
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
    <li data-testid="direct-payment-decide-row">
      <PaymentFacts payment={payment} locale={locale} />
      {payment.decision !== "DECLARED" ? <p role="status">{c.status[payment.decision]}{payment.decisionReason ? ` — ${payment.decisionReason}` : ""}</p> : (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="paymentId" value={payment.id} />
          <input type="hidden" name="idempotencyKey" value={key} />
          <label className="ws-field ws-form__wide" htmlFor={`${id}-reason`}>{c.decisionReason}
            <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={2000} rows={3} />
          </label>
          <div className="ws-actions ws-form__wide">
            <button type="submit" name="decision" value="confirm" className="admin-primary-cta" disabled={pending}>{c.confirm}</button>
            <button type="submit" name="decision" value="dispute" className="admin-soft-cta" disabled={pending}>{c.dispute}</button>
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
    <section aria-labelledby={`${id}-title`} className="client-card" data-testid="direct-payment-decide">
      <WorkspaceHeading id={`${id}-title`} Icon={CircleCheck} tone="peach" title={c.decideTitle} detail={c.decideIntro} />
      {payments.length === 0 ? <WorkspaceEmpty Icon={CircleCheck} title={c.decideNone} /> : <ul className="ws-cards" data-wide="true">{payments.map((payment) => <DecideRow key={payment.id} payment={payment} locale={locale} />)}</ul>}
    </section>
  );
}

export type AllocationCandidate = DirectPaymentRow & { suggestedFranchiseId: string | null; suggestedPriceMinor: string; itMission: boolean };

function AllocateRow({ payment, locale }: { payment: AllocationCandidate; locale: Locale }) {
  const c = directPaymentCopy(locale);
  const [state, action, pending] = useActionState(allocateCommissionAction, directPaymentIdle);
  const [key] = useState(() => `alloc-${crypto.randomUUID()}`);
  const id = useId();
  return (
    <li data-testid="direct-payment-allocate-row">
      <PaymentFacts payment={payment} locale={locale} />
      {payment.itMission ? <p>{payment.suggestedFranchiseId ? c.allocateIt : c.allocateItMissing}</p> : null}
      {payment.itMission && !payment.suggestedFranchiseId ? null : <form action={action} className="ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="paymentId" value={payment.id} />
        <input type="hidden" name="franchiseId" value={payment.suggestedFranchiseId ?? ""} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <label className="ws-field" htmlFor={`${id}-price`}>{c.priceExTax}
          <input id={`${id}-price`} name="price" required inputMode="decimal" pattern="\d{1,12}([.,]\d{1,2})?" dir="ltr" defaultValue={minorToDecimal(payment.suggestedPriceMinor)} />
        </label>
        <label className="ws-field ws-form__wide" htmlFor={`${id}-fees`}>{c.fees}
          <textarea id={`${id}-fees`} name="fees" dir="ltr" rows={2} />
        </label>
        <div className="ws-actions ws-form__wide"><button type="submit" className="admin-primary-cta" disabled={pending}>{c.allocate}</button></div>
        <Outcome state={state} locale={locale} />
      </form>}
    </li>
  );
}

/** Finance : paiements confirmés en attente de répartition de la commission. */
export function AllocatePaymentsPanel({ locale, payments }: { locale: Locale; payments: AllocationCandidate[] }) {
  const c = directPaymentCopy(locale);
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="client-card" data-testid="direct-payment-allocate">
      <WorkspaceHeading id={`${id}-title`} Icon={PieChart} tone="violet" title={c.allocateTitle} detail={c.allocateIntro} />
      {payments.length === 0 ? <WorkspaceEmpty Icon={PieChart} title={c.allocateNone} /> : <ul className="ws-cards" data-wide="true">{payments.map((payment) => <AllocateRow key={payment.id} payment={payment} locale={locale} />)}</ul>}
    </section>
  );
}

function ReceiptRow({ receivable, locale, canWrite }: { receivable: CommissionReceivable; locale: Locale; canWrite: boolean }) {
  const c = directPaymentCopy(locale);
  const [state, action, pending] = useActionState(recordCommissionReceiptAction, directPaymentIdle);
  const [key] = useState(() => `receipt-${crypto.randomUUID()}`);
  const [today] = useState(() => casablancaDayKey(new Date()));
  const id = useId();
  return (
    <li data-testid="commission-receipt-row">
      <dl className="ws-lines">
        <div><dt>{c.client}</dt><dd>{receivable.clientName}</dd></div>
        <div><dt>{c.provider}</dt><dd>{receivable.providerName}</dd></div>
        <div><dt>{c.clientPaymentReference}</dt><dd><span dir="ltr">{receivable.paymentReference}</span></dd></div>
        <div><dt>{c.commissionDue}</dt><dd dir="ltr">{formatMinor(receivable.commissionMinor, receivable.currency, locale)}</dd></div>
        <div><dt>{c.commissionReceived}</dt><dd dir="ltr">{formatMinor(receivable.receivedMinor, receivable.currency, locale)}</dd></div>
        <div><dt>{c.commissionOutstanding}</dt><dd dir="ltr">{formatMinor(receivable.outstandingMinor, receivable.currency, locale)}</dd></div>
      </dl>
      {canWrite ? (
        <form action={action} className="ws-form">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="allocationId" value={receivable.allocationId} />
          <input type="hidden" name="idempotencyKey" value={key} />
          <label className="ws-field" htmlFor={`${id}-amount`}>{c.receiptAmount}
            <input id={`${id}-amount`} name="amount" required inputMode="decimal" pattern="\d{1,12}([.,]\d{1,2})?" dir="ltr" defaultValue={minorToDecimal(receivable.outstandingMinor)} />
          </label>
          <label className="ws-field" htmlFor={`${id}-date`}>{c.receivedOn}
            <input id={`${id}-date`} name="receivedOn" type="date" required dir="ltr" defaultValue={today} max={today} />
          </label>
          <label className="ws-field" htmlFor={`${id}-method`}>{c.method}
            <select id={`${id}-method`} name="method" required defaultValue="BANK_TRANSFER">
              {paymentMethods.map((method) => <option key={method} value={method}>{c.methods[method]}</option>)}
            </select>
          </label>
          <label className="ws-field" htmlFor={`${id}-reference`}>{c.reference}
            <input id={`${id}-reference`} name="reference" required minLength={3} maxLength={200} dir="ltr" />
          </label>
          <div className="ws-actions ws-form__wide"><button type="submit" className="admin-primary-cta" disabled={pending || state.status === "success"}>{c.recordReceipt}</button></div>
          <Outcome state={state} locale={locale} />
        </form>
      ) : null}
    </li>
  );
}

/** Finance : commissions réparties dont Matricia n'a pas encore reçu tout le montant. */
export function CommissionReceiptsPanel({ locale, receivables, canWrite }: { locale: Locale; receivables: CommissionReceivable[] | null; canWrite: boolean }) {
  const c = directPaymentCopy(locale);
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="client-card" data-testid="commission-receipts">
      <WorkspaceHeading id={`${id}-title`} Icon={HandCoins} tone="mint" title={c.receiptTitle} detail={c.receiptIntro} />
      {receivables === null ? <p role="alert">{c.receiptLoadFailed}</p>
        : receivables.length === 0 ? <WorkspaceEmpty Icon={HandCoins} title={c.receiptNone} />
        : <PagedList className="ws-cards" pageSize={8} locale={locale} label={c.receiptTitle} items={receivables.map((receivable) => <ReceiptRow key={`${receivable.allocationId}:${receivable.receivedMinor}`} receivable={receivable} locale={locale} canWrite={canWrite} />)} />}
    </section>
  );
}
