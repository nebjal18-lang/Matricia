import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { ListChecks,PiggyBank } from "lucide-react";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { ReactNode } from "react";
import type { CorePotBeneficiary,CorePotWorkspace } from "@/modules/admin/data/core-pot/model";
import { formatCivilDay,formatDateTimeCasablanca,formatMinorAmount } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import {
addCorePotExpenseAction,
addCorePotReceiptsAction,
cancelCorePotPaymentAction,
closeCorePotPeriodAction,
confirmCorePotPaymentAction,
openCorePotAction,
prepareCorePotPaymentAction,
} from "./core-pot-actions";
import { corePotCopy } from "./core-pot-copy";
import { CorePotProofField } from "./core-pot-proof-field";

const field = "min-h-11 w-full min-w-0 rounded-lg border px-2";
const primary = "admin-soft-cta inline-flex min-h-11 items-center justify-self-start";
const secondary = "admin-btn-outline inline-flex min-h-11 items-center justify-self-start rounded-full px-4";
const table = "client-table w-full [&_td]:p-2 [&_td]:align-top [&_th]:p-2 [&_th]:text-start [&_th]:align-top";

function Card({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="client-card min-w-0 space-y-3" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

/** A wide table stays reachable with the keyboard when it scrolls sideways on a phone. */
function Scroll({ label, children }: { label: string; children: ReactNode }) {
  return <div className="client-table-wrap" role="region" aria-label={label} tabIndex={0}>{children}</div>;
}

/** Readers get the same table without any form around it. */
function ReceiptsForm({ bookId, locale, children }: { bookId: string | null; locale: Locale; children: ReactNode }) {
  if (bookId === null) return <div className="grid gap-3">{children}</div>;
  return (
    <form action={addCorePotReceiptsAction} className="grid gap-3">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="bookId" value={bookId} />
      {children}
    </form>
  );
}

function nextDay(day: string): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

export function CorePotScreen({ locale, data, result, counts }: {
  locale: Locale;
  data: CorePotWorkspace;
  result: string | null;
  counts: { added: number; failed: number } | null;
}) {
  const c = corePotCopy[locale];
  const book = data.books.find((item) => item.id === data.bookId) ?? null;
  const currency = book?.currency ?? "MAD";
  const money = (value: string) => <span dir="ltr" className="whitespace-nowrap">{formatMinorAmount(value, currency, locale)}</span>;
  const day = (value: string) => formatCivilDay(value, locale);
  const partner = (code: CorePotBeneficiary) => (code === "NEOXA_JALIL" ? c.neoxa : c.asma);
  const writable = data.canWrite && book?.status === "OPEN" && data.rule !== null;
  const hidden = (bookId: string) => <>
    <input type="hidden" name="locale" value={locale} />
    <input type="hidden" name="bookId" value={bookId} />
  </>;
  const resultText = result && result in c.results ? c.results[result as keyof typeof c.results] : null;
  const banner = resultText
    ? <p id="resultat" role="status" data-result={result} className="client-card">{resultText}{counts ? ` ${c.counts(counts.added, counts.failed)}` : ""}</p>
    : null;

  if (!book) {
    return (
      <div className="client-stack">
        {banner}
        {data.canWrite && data.rule ? (
          <Card id="pot-open-title" title={c.openTitle}>
            <p>{c.openLead}</p>
            <form action={openCorePotAction} className="grid gap-3">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="ruleVersionId" value={data.rule.id} />
              <input type="hidden" name="idempotencyKey" value={randomUUID()} />
              <label htmlFor="pot-organization" className="grid gap-1">{c.organization}
                <select id="pot-organization" name="organizationId" required defaultValue="" className={field}>
                  <option value="" disabled>{c.chooseOrganization}</option>
                  {data.organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name="confirmed" required />
                <span>{c.confirmOrganization}</span>
              </label>
              <button type="submit" className={primary}>{c.openSubmit}</button>
            </form>
          </Card>
        ) : (
          <WorkspaceEmpty Icon={PiggyBank} title={c.notOpened} detail={data.rule ? c.notOpenedWho : c.notOpenedRule}>
            <Link className="admin-primary-cta" href={`/${locale}/administration/utilisateurs?role=FINANCE_MANAGER`}>{c.notOpenedLink}</Link>
          </WorkspaceEmpty>
        )}
        <section className="client-card" aria-labelledby="pot-steps">
          <WorkspaceHeading id="pot-steps" Icon={ListChecks} tone="mint" title={c.stepsTitle} />
          <ol className="ws-steps">{c.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        </section>
      </div>
    );
  }

  const lastClosedDay = data.closures.reduce<string | null>((last, item) => (last === null || item.periodEnd > last ? item.periodEnd : last), null);
  const closeStart = lastClosedDay ? nextDay(lastClosedDay) : data.rule?.effectiveFrom ?? data.today;
  const somethingDue = BigInt(data.balances.neoxaDueMinor) > 0n || BigInt(data.balances.asmaDueMinor) > 0n;

  return (
    <div className="client-stack">
      {banner}
      <p>{c.heldBy} : <strong>{book.organizationName}</strong></p>
      {data.books.length > 1 ? (
        <nav aria-label={c.title} className="flex flex-wrap gap-3">
          {data.books.map((item) => (
            <Link key={item.id} href={`/${locale}/administration/finance/caisse-partenaires?caisse=${item.id}`} aria-current={item.id === book.id ? "page" : undefined} className="inline-flex min-h-11 items-center underline">
              {item.organizationName} · {item.currency}
            </Link>
          ))}
        </nav>
      ) : null}
      {data.canWrite ? null : <p role="note" className="rounded-xl border p-4">{c.readOnly}</p>}

      <Card id="pot-summary-title" title={c.summaryTitle}>
        <dl className="grid gap-3 sm:grid-cols-3">
          <div><dt>{c.revenue}</dt><dd data-open="revenue">{money(data.open.revenueMinor)}</dd></div>
          <div><dt>{c.costs}</dt><dd data-open="costs">{money(data.open.costsMinor)}</dd></div>
          <div><dt>{c.remainder}</dt><dd data-open="remainder"><strong>{money(data.open.remainderMinor)}</strong></dd></div>
        </dl>
        <h3>{c.owedTitle}</h3>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div><dt>{c.neoxa}</dt><dd data-due="NEOXA_JALIL"><strong>{money(data.balances.neoxaDueMinor)}</strong> · {c.paid} {money(data.balances.neoxaPaidMinor)}</dd></div>
          <div><dt>{c.asma}</dt><dd data-due="ASMA_MATRICIA"><strong>{money(data.balances.asmaDueMinor)}</strong> · {c.paid} {money(data.balances.asmaPaidMinor)}</dd></div>
        </dl>
      </Card>

      <Card id="pot-receipts-title" title={c.receiptsTitle}>
        {data.candidates.length === 0 ? <p>{c.receiptsEmpty}</p> : (
          <ReceiptsForm bookId={writable ? book.id : null} locale={locale}>
            <Scroll label={c.receiptsTitle}>
              <table className={table}>
                <caption className="sr-only">{c.receiptsTitle}</caption>
                <thead><tr>{writable ? <th scope="col">{c.receiptsSelect}</th> : null}<th scope="col">{c.payer}</th><th scope="col">{c.kind}</th><th scope="col">{c.date}</th><th scope="col">{c.amount}</th></tr></thead>
                <tbody>
                  {data.candidates.map((item) => (
                    <tr key={`${item.kind}-${item.ledgerId}`}>
                      {writable ? <td><input type="checkbox" name="receipt" value={`${item.kind}:${item.ledgerId}:${item.journalId}`} defaultChecked aria-label={`${c.receiptsSelect} ${item.payerName} ${day(item.date)}`} className="size-6" /></td> : null}
                      <th scope="row">{item.payerName}</th>
                      <td>{c.kinds[item.kind]}</td>
                      <td>{day(item.date)}</td>
                      <td>{money(item.amountMinor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Scroll>
            {data.candidateCount > data.candidates.length ? <p className="text-sm">{c.receiptsMore(data.candidates.length, data.candidateCount)}</p> : null}
            {writable ? <button type="submit" className={primary}>{c.receiptsSubmit}</button> : null}
          </ReceiptsForm>
        )}
      </Card>

      {writable && data.rule ? (
        <Card id="pot-expense-title" title={c.expenseTitle}>
          <p>{c.expenseLead}</p>
          <form action={addCorePotExpenseAction} className="grid gap-3 sm:grid-cols-2">
            {hidden(book.id)}
            <input type="hidden" name="idempotencyKey" value={randomUUID()} />
            <label htmlFor="pot-expense-category" className="grid gap-1">{c.expenseCategory}
              <select id="pot-expense-category" name="category" required className={field}>
                <option value="MARKETING_COST">{c.categories.MARKETING_COST}</option>
                <option value="OPERATING_CHARGE">{c.categories.OPERATING_CHARGE}</option>
              </select>
            </label>
            <label htmlFor="pot-expense-amount" className="grid gap-1">{c.expenseAmount}
              <input id="pot-expense-amount" name="amount" required inputMode="decimal" pattern="\d{1,12}([.,]\d{1,2})?" dir="ltr" className={field} />
            </label>
            <label htmlFor="pot-expense-date" className="grid gap-1">{c.expenseDate}
              <input id="pot-expense-date" name="spentOn" type="date" required min={data.rule.effectiveFrom} max={data.today} defaultValue={data.today} dir="ltr" className={field} />
            </label>
            <label htmlFor="pot-expense-reason" className="grid gap-1">{c.expenseReason}
              <input id="pot-expense-reason" name="reason" required minLength={3} maxLength={900} className={field} />
            </label>
            <button type="submit" className={primary}>{c.expenseSubmit}</button>
          </form>
        </Card>
      ) : null}

      {writable && data.rule ? (
        <Card id="pot-close-title" title={c.closeTitle}>
          <p>{c.closeLead}</p>
          {closeStart > data.today ? <p data-closed-until={lastClosedDay}>{c.closedUntilToday}</p> : <form action={closeCorePotPeriodAction} className="grid gap-3 sm:grid-cols-2">
            {hidden(book.id)}
            <input type="hidden" name="ruleVersionId" value={data.rule.id} />
            <input type="hidden" name="cutoffAt" value={data.asOf} />
            <input type="hidden" name="idempotencyKey" value={randomUUID()} />
            <label htmlFor="pot-period-start" className="grid gap-1">{c.periodStart}
              <input id="pot-period-start" name="periodStart" type="date" required min={data.rule.effectiveFrom} defaultValue={closeStart} dir="ltr" className={field} />
            </label>
            <label htmlFor="pot-period-end" className="grid gap-1">{c.periodEnd}
              <input id="pot-period-end" name="periodEnd" type="date" required min={data.rule.effectiveFrom} defaultValue={data.today} dir="ltr" className={field} />
            </label>
            <label htmlFor="pot-period-reason" className="grid gap-1 sm:col-span-2">{c.closeReason}
              <input id="pot-period-reason" name="reason" required minLength={10} maxLength={1000} className={field} />
            </label>
            <button type="submit" className={primary}>{c.closeSubmit}</button>
          </form>}
        </Card>
      ) : null}

      <Card id="pot-closures-title" title={c.closuresTitle}>
        {data.closures.length === 0 ? <p>{c.closuresEmpty}</p> : (
          <Scroll label={c.closuresTitle}>
            <table className={table}>
              <caption className="sr-only">{c.closuresTitle}</caption>
              <thead><tr><th scope="col">{c.period}</th><th scope="col">{c.revenue}</th><th scope="col">{c.costs}</th><th scope="col">{c.remainder}</th><th scope="col">{c.neoxa}</th><th scope="col">{c.asma}</th><th scope="col">{c.status}</th></tr></thead>
              <tbody>
                {data.closures.map((item) => {
                  const period = `${day(item.periodStart)} – ${day(item.periodEnd)}`;
                  return (
                    <tr key={item.id} data-closure={item.periodStart}>
                      <th scope="row" className="min-w-40">{period}<span className="block text-sm">{c.version} {item.version} · {formatDateTimeCasablanca(item.closedAt, locale)}</span></th>
                      <td>{money(item.revenueMinor)}</td>
                      <td>{money(item.costsMinor)}</td>
                      <td>{money(item.remainderMinor)}</td>
                      <td>{money(item.neoxaMinor)}</td>
                      <td>{money(item.asmaMinor)}</td>
                      <td>
                        {item.needsRecalculation ? c.needsRecalculation : c.upToDate}
                        {item.needsRecalculation && writable && data.rule ? (
                          <form action={closeCorePotPeriodAction}>
                            {hidden(book.id)}
                            <input type="hidden" name="ruleVersionId" value={data.rule.id} />
                            <input type="hidden" name="cutoffAt" value={data.asOf} />
                            <input type="hidden" name="periodStart" value={item.periodStart} />
                            <input type="hidden" name="periodEnd" value={item.periodEnd} />
                            <input type="hidden" name="reason" value={c.recalculationReason} />
                            <input type="hidden" name="idempotencyKey" value={randomUUID()} />
                            <button type="submit" className={secondary}>{c.recalculate(period)}</button>
                          </form>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Scroll>
        )}
      </Card>

      <Card id="pot-pay-title" title={c.payTitle}>
        <p>{c.payLead}</p>
        {writable && somethingDue ? (
          <form action={prepareCorePotPaymentAction} className="grid gap-3 sm:grid-cols-2" aria-label={c.prepareSubmit}>
            {hidden(book.id)}
            <input type="hidden" name="idempotencyKey" value={randomUUID()} />
            <label htmlFor="pot-pay-beneficiary" className="grid gap-1">{c.beneficiary}
              <select id="pot-pay-beneficiary" name="beneficiary" required className={field}>
                <option value="NEOXA_JALIL">{c.neoxa}</option>
                <option value="ASMA_MATRICIA">{c.asma}</option>
              </select>
            </label>
            <label htmlFor="pot-pay-amount" className="grid gap-1">{c.payAmount}
              <input id="pot-pay-amount" name="amount" required inputMode="decimal" pattern="\d{1,12}([.,]\d{1,2})?" dir="ltr" className={field} />
            </label>
            <label htmlFor="pot-pay-date" className="grid gap-1">{c.paidOn}
              <input id="pot-pay-date" name="paidOn" type="date" required max={data.today} defaultValue={data.today} dir="ltr" className={field} />
            </label>
            <label htmlFor="pot-pay-reference" className="grid gap-1">{c.reference}
              <input id="pot-pay-reference" name="reference" required minLength={3} maxLength={200} className={field} />
            </label>
            <button type="submit" className={primary}>{c.prepareSubmit}</button>
          </form>
        ) : null}

        <h3>{c.pendingTitle}</h3>
        {data.pendingPayments.length === 0 ? <p>{c.pendingEmpty}</p> : (
          <ul className="space-y-3">
            {data.pendingPayments.map((item) => (
              <li key={item.journalId} className="space-y-3 rounded-lg border p-3" data-pending={item.beneficiary}>
                <p><strong>{partner(item.beneficiary)}</strong> · {money(item.amountMinor)} · {day(item.paidOn)} · {item.reference}</p>
                {item.preparedByMe ? <p>{c.waitingSecond}</p> : writable ? (
                  <form action={confirmCorePotPaymentAction} className="grid gap-3">
                    {hidden(book.id)}
                    <input type="hidden" name="journalId" value={item.journalId} />
                    <input type="hidden" name="beneficiary" value={item.beneficiary} />
                    <input type="hidden" name="amountMinor" value={item.amountMinor} />
                    <input type="hidden" name="reference" value={item.reference} />
                    <input type="hidden" name="idempotencyKey" value={randomUUID()} />
                    <CorePotProofField id={`pot-proof-${item.journalId}`} label={c.proof} hint={c.proofHint} ready={c.proofReady} />
                    <button type="submit" className={primary}>{c.confirmSubmit}</button>
                  </form>
                ) : null}
                {writable ? (
                  <form action={cancelCorePotPaymentAction} className="grid gap-2">
                    {hidden(book.id)}
                    <input type="hidden" name="journalId" value={item.journalId} />
                    <label htmlFor={`pot-cancel-${item.journalId}`} className="grid gap-1">{c.cancelReason}
                      <input id={`pot-cancel-${item.journalId}`} name="reason" required minLength={3} maxLength={900} className={field} />
                    </label>
                    <button type="submit" className={secondary}>{c.cancelSubmit}</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <h3>{c.payoutsTitle}</h3>
        {data.payouts.length === 0 ? <p>{c.payoutsEmpty}</p> : (
          <Scroll label={c.payoutsTitle}>
            <table className={table}>
              <caption className="sr-only">{c.payoutsTitle}</caption>
              <thead><tr><th scope="col">{c.beneficiary}</th><th scope="col">{c.amount}</th><th scope="col">{c.reference}</th><th scope="col">{c.date}</th></tr></thead>
              <tbody>
                {data.payouts.map((item) => (
                  <tr key={item.id}>
                    <th scope="row">{partner(item.beneficiary)}</th>
                    <td>{money(item.amountMinor)}</td>
                    <td>{item.reference}</td>
                    <td>{formatDateTimeCasablanca(item.at, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Scroll>
        )}
      </Card>

      <Card id="pot-entries-title" title={c.entriesTitle}>
        {data.entries.length === 0 ? <p>{c.entriesEmpty}</p> : (
          <Scroll label={c.entriesTitle}>
            <table className={table}>
              <caption className="sr-only">{c.entriesTitle}</caption>
              <thead><tr><th scope="col">{c.date}</th><th scope="col">{c.kind}</th><th scope="col">{c.reasonColumn}</th><th scope="col">{c.amount}</th><th scope="col">{c.status}</th></tr></thead>
              <tbody>
                {data.entries.map((item) => {
                  const reversal = item.effect.startsWith("REVERSAL_");
                  const outgoing = item.effect === "COST" || item.effect === "REVERSAL_REVENUE";
                  return (
                    <tr key={item.id}>
                      <th scope="row" className="whitespace-nowrap">{day(item.date)}</th>
                      <td>{reversal ? `${c.reversal} · ` : ""}{c.categories[item.category]}{item.payerName ? <span className="block text-sm">{item.payerName}</span> : null}</td>
                      <td>{reversal ? "—" : item.reason}</td>
                      <td>{money(outgoing ? `-${item.amountMinor}` : item.amountMinor)}</td>
                      <td>{item.reversed ? c.cancelled : item.closed ? c.closed : c.open}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Scroll>
        )}
        {data.entryCount > data.entries.length ? <p className="text-sm">{c.entriesMore(data.entries.length, data.entryCount)}</p> : null}
      </Card>
    </div>
  );
}
