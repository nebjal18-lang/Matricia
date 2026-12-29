import { formatDateCasablanca, formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import{PagedBillingTable}from"./paged-history";
import{workflowStatusLabel}from"@/modules/shared/lib/i18n/workflow-statuses";
import Link from "next/link";
import { formatMinor, type BillingDashboard, type ProviderCommissionReceipt } from "@/modules/provider/data/billing/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getBillingMessages, type BillingMessages } from "@/modules/provider/screens/facturation/messages";
import { SchedulePlanForm } from "./schedule-plan-form";
import { SchedulePlanDialog } from "./schedule-plan-dialog";
import { summarizeMatriciaBalance, type MatriciaBalance } from "@/modules/provider/data/billing/matricia-balance";

export type LedgerKind = "pre-releve" | "factures" | "echeancier" | "commissions";

function eventLabel(type: string, m: BillingMessages) {
  if (type === "CLIENT_RECEIPT_CONFIRMED") return m.receiptConfirmed;
  if (type === "COMMISSION_ACCRUAL") return m.commission;
  if (type === "PENALTY_ACCRUAL") return m.penalty;
  if (type === "ADJUSTMENT") return m.adjustment;
  return m.other;
}

export function ledgerHref(locale: Locale, kind: LedgerKind, query: string) {
  const segment = kind === "pre-releve" ? "pre-releve" : kind === "factures" ? "factures-matricia" : kind === "echeancier" ? "echeancier" : "commissions";
  return `/${locale}/sous-traitant/facturation/${segment}${query}`;
}

export function LedgerCycleNav({ locale, query, active }: { locale: Locale; query: string; active: LedgerKind }) {
  const m = getBillingMessages(locale);
  const items: Array<[LedgerKind, string]> = [
    ["pre-releve", m.preReleve],
    ["factures", m.facturesMatricia],
    ["echeancier", m.echeancier],
    ["commissions", m.commissionsTitle],
  ];
  return (
    <nav className="client-tabs" aria-label={m.ledgerNav}>
      {items.map(([kind, label]) => (
        <Link key={kind} href={ledgerHref(locale, kind, query)} aria-current={kind === active ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}

export function ProviderLedgerBoard({
  locale,
  query,
  kind,
  dashboard,
  receipts,
  planKey,
  today,
}: {
  locale: Locale;
  query: string;
  kind: LedgerKind;
  dashboard: BillingDashboard;
  receipts?: ProviderCommissionReceipt[];
  planKey?: string | undefined;
  /** Casablanca calendar date (YYYY-MM-DD) used to flag overdue invoices. */
  today?: string | undefined;
}) {
  const m = getBillingMessages(locale);
  const lead = kind === "pre-releve" ? m.preReleveLead : kind === "factures" ? m.facturesMatriciaLead : kind === "echeancier" ? m.echeancierLead : m.commissionsLead;
  const balance = summarizeMatriciaBalance(dashboard.invoices, today ?? new Date().toISOString().slice(0, 10));
  return (
    <main className="client-page client-stack">
      <MatriciaBalanceSummary locale={locale} balance={balance} />
      <LedgerCycleNav locale={locale} query={query} active={kind} />
      <article className="client-card">
        <p>{lead}</p>
        {kind === "pre-releve" ? <PayablesTable locale={locale} dashboard={dashboard} m={m} /> : null}
        {kind === "factures" ? <InvoicesTable locale={locale} query={query} dashboard={dashboard} m={m} /> : null}
        {kind === "echeancier" ? <ScheduleTables locale={locale} query={query} dashboard={dashboard} m={m} planKey={balance.planEligible ? planKey : undefined} /> : null}
        {kind === "commissions" ? <CommissionsTable locale={locale} query={query} receipts={receipts ?? []} m={m} /> : null}
      </article>
    </main>
  );
}

function MatriciaBalanceSummary({ locale, balance }: { locale: Locale; balance: MatriciaBalance }) {
  const ar = locale === "ar";
  const dateLabel = balance.nextDueOn
    ? new Intl.DateTimeFormat(ar ? "ar-MA" : "fr-MA", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${balance.nextDueOn}T00:00:00Z`))
    : null;
  return (
    <section className="client-card provider-balance" aria-label={ar ? "ملخص المستحقات لماتريسيا" : "Résumé de ce que je dois à Matricia"}>
      <div>
        <small>{ar ? "المبلغ المستحق" : "Montant dû"}</small>
        <strong dir="ltr">{balance.due.length === 0 ? formatMinor("0", "MAD", locale) : balance.due.map((item) => formatMinor(item.amountMinor, item.currency, locale)).join(" · ")}</strong>
      </div>
      <div>
        <small>{ar ? "الاستحقاق القادم" : "Prochaine échéance"}</small>
        <strong>{dateLabel ?? (ar ? "لا يوجد" : "Aucune")}</strong>
      </div>
      {balance.overdue ? <p role="status" className="provider-balance-alert">{getBillingMessages(locale).overdueHold}</p> : null}
    </section>
  );
}

function PayablesTable({ locale, dashboard, m }: { locale: Locale; dashboard: BillingDashboard; m: BillingMessages }) {
  if (dashboard.payables.length === 0) return <p>{m.empty}</p>;
  return (
    <PagedBillingTable locale={locale}>
      <thead><tr><th>{m.date}</th><th>{m.event}</th><th>{m.amount}</th></tr></thead>
      <tbody>
        {dashboard.payables.map((row) => (
          <tr key={row.id}>
            <td>{formatDateCasablanca(row.occurredOn, locale)}</td>
            <td>{eventLabel(row.eventType, m)}</td>
            <td dir="ltr">{formatMinor(row.totalDueMinor, row.currency, locale)}</td>
          </tr>
        ))}
      </tbody>
    </PagedBillingTable>
  );
}

function InvoicesTable({ locale, query, dashboard, m }: { locale: Locale; query: string; dashboard: BillingDashboard; m: BillingMessages }) {
  if (dashboard.invoices.length === 0) return <p>{m.empty}</p>;
  return (
    <PagedBillingTable locale={locale}>
      <thead><tr><th>{m.number}</th><th>{m.due}</th><th>{m.amount}</th><th>{m.outstanding}</th><th>{m.status}</th></tr></thead>
      <tbody>
        {dashboard.invoices.map((row) => (
          <tr key={row.id}>
            <td><Link href={`/${locale}/sous-traitant/facturation/${row.id}${query}`} className="client-text-link" dir="ltr">{row.number}</Link></td>
            <td>{formatDateCasablanca(row.dueOn, locale)}</td>
            <td dir="ltr">{formatMinor(row.totalMinor, row.currency, locale)}</td>
            <td dir="ltr">{formatMinor(row.outstandingMinor, row.currency, locale)}</td>
            <td>{workflowStatusLabel(row.paymentStatus,locale)}</td>
          </tr>
        ))}
      </tbody>
    </PagedBillingTable>
  );
}

function ScheduleTables({ locale, query, dashboard, m, planKey }: { locale: Locale; query: string; dashboard: BillingDashboard; m: BillingMessages; planKey?: string | undefined }) {
  const open = dashboard.invoices.filter((row) => row.outstandingMinor !== "0").slice().sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  return (
    <div className="client-stack">
      {open.length === 0 ? <p>{m.empty}</p> : (
        <PagedBillingTable locale={locale}>
          <thead><tr><th>{m.invoice}</th><th>{m.dueSoon}</th><th>{m.outstanding}</th><th>{m.status}</th></tr></thead>
          <tbody>
            {open.map((row) => (
              <tr key={row.id}>
                <td><Link href={`/${locale}/sous-traitant/facturation/${row.id}${query}`} className="client-text-link" dir="ltr">{row.number}</Link></td>
                <td>{formatDateCasablanca(row.dueOn, locale)}</td>
                <td dir="ltr">{formatMinor(row.outstandingMinor, row.currency, locale)}</td>
                <td>{workflowStatusLabel(row.paymentStatus,locale)}</td>
              </tr>
            ))}
          </tbody>
        </PagedBillingTable>
      )}
      <h3>{m.paymentPlans}</h3>
      {dashboard.paymentPlans.length === 0 ? <p>{m.empty}</p> : (
        <PagedBillingTable locale={locale}>
          <thead><tr><th>{m.invoice}</th><th>{m.status}</th><th>{m.installment}</th></tr></thead>
          <tbody>
            {dashboard.paymentPlans.map((plan) => (
              <tr key={plan.id}>
                <td dir="ltr">{plan.invoiceNumber}</td>
                <td>{workflowStatusLabel(plan.status,locale)}</td>
                <td>{plan.installments.map((item) => `${formatDateCasablanca(item.dueOn, locale)} · ${(plan.currency?formatMinor(item.amountMinor,plan.currency,locale):(locale==="ar"?"المبلغ غير متاح: عملة الفاتورة غير محملة":"Montant indisponible : devise de la facture non chargée"))}`).join(" · ")}</td>
              </tr>
            ))}
          </tbody>
        </PagedBillingTable>
      )}
      {planKey ? (
        <SchedulePlanDialog label={m.requestPlan} closeLabel={locale === "ar" ? "إغلاق" : "Fermer"}>
          <SchedulePlanForm dashboard={dashboard} locale={locale} m={m} keyValue={planKey} />
        </SchedulePlanDialog>
      ) : null}
      <h3>{m.payments}</h3>
      {dashboard.payments.length === 0 ? <p>{m.empty}</p> : (
        <PagedBillingTable locale={locale}>
          <thead><tr><th>{m.reference}</th><th>{m.paidOn}</th><th>{m.amount}</th></tr></thead>
          <tbody>
            {dashboard.payments.map((row) => (
              <tr key={row.id}>
                <td dir="ltr">{row.reference}</td>
                <td>{formatDateCasablanca(row.paidOn, locale)}</td>
                <td dir="ltr">{formatMinor(row.amountMinor, row.currency, locale)}</td>
              </tr>
            ))}
          </tbody>
        </PagedBillingTable>
      )}
    </div>
  );
}

function CommissionsTable({ locale, query, receipts, m }: { locale: Locale; query: string; receipts: ProviderCommissionReceipt[]; m: BillingMessages }) {
  if (receipts.length === 0) return <p>{m.empty}</p>;
  return (
    <PagedBillingTable locale={locale}>
      <thead><tr><th>{m.receipt}</th><th>{m.invoice}</th><th>{m.commission}</th><th>{m.tax}</th><th>{m.date}</th></tr></thead>
      <tbody>
        {receipts.map((row) => (
          <tr key={row.id}>
            <td dir="ltr">{row.reference}</td>
            <td><Link href={`/${locale}/sous-traitant/facturation/${row.invoiceId}${query}`} className="client-text-link" dir="ltr">{row.invoiceNumber}</Link></td>
            <td dir="ltr">{formatMinor(row.commissionMinor, row.currency, locale)}</td>
            <td dir="ltr">{formatMinor(row.taxMinor, row.currency, locale)}</td>
            <td dir="ltr">{formatDateTimeCasablanca(row.recordedAt, locale)}</td>
          </tr>
        ))}
      </tbody>
    </PagedBillingTable>
  );
}
