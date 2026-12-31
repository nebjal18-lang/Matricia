import Link from "@/modules/shared/ui/intent-link";
import type { ReactNode } from "react";
import { CalendarClock,CalendarRange,Coins,FileText,Receipt,ScrollText,type LucideIcon } from "lucide-react";
import { formatDateCasablanca,formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { formatMinor,type BillingDashboard,type ProviderCommissionReceipt } from "@/modules/provider/data/billing/model";
import { summarizeMatriciaBalance } from "@/modules/provider/data/billing/matricia-balance";
import { getBillingMessages,type BillingMessages } from "@/modules/provider/screens/facturation/messages";
import { PagedBillingTable } from "./paged-history";
import { SchedulePlanForm } from "./schedule-plan-form";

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

function Ledger({ id, Icon, title, detail, head, locale, rows }: { id: string; Icon: LucideIcon; title: string; detail?: string | undefined; head: readonly string[]; locale: Locale; rows: ReactNode }) {
  return (
    <section className="client-card" aria-labelledby={id}>
      <WorkspaceHeading id={id} Icon={Icon} title={title} detail={detail} />
      <PagedBillingTable locale={locale}>
        <thead><tr>{head.map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows}</tbody>
      </PagedBillingTable>
    </section>
  );
}

/** What the sous-traitant owes Matricia: the balance on top, then one list per tab. */
export function ProviderLedgerBoard({ locale, query, kind, dashboard, receipts = [], planKey, today, missionNames = {}, missionClients = {} }: {
  locale: Locale;
  query: string;
  kind: LedgerKind;
  dashboard: BillingDashboard;
  receipts?: ProviderCommissionReceipt[];
  planKey?: string | undefined;
  /** Casablanca calendar date (YYYY-MM-DD) used to flag overdue invoices. */
  today?: string | undefined;
  missionNames?: Record<string, string>;
  /** Mission → name of its client, as signed in the contract. */
  missionClients?: Record<string, string>;
}) {
  const ar = locale === "ar", tr = (fr: string, arabic: string) => (ar ? arabic : fr);
  const m = getBillingMessages(locale);
  const balance = summarizeMatriciaBalance(dashboard.invoices, today ?? new Date().toISOString().slice(0, 10));
  const open = dashboard.invoices.filter((row) => row.outstandingMinor !== "0").slice().sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  const money = (value: string, currency: string) => <bdi dir="ltr">{formatMinor(value, currency, locale)}</bdi>;
  const invoiceLink = (id: string, number: string) => <Link href={`/${locale}/sous-traitant/facturation/${id}${query}`} className="client-text-link"><bdi>{number}</bdi></Link>;
  const status = (value: string, settled: boolean) => <span className="client-status-chip" data-tone={settled ? "mint" : value === "OVERDUE" ? "coral" : "peach"}>{workflowStatusLabel(value, locale)}</span>;
  return (
    <main className="client-page client-stack">
      <WorkspaceFigures title={tr("Résumé de ce que je dois à Matricia", "ملخص المستحقات لماتريسيا")} items={[
        { id: "due", label: tr("Je dois à Matricia", "ما أدين به لماتريسيا"), value: <bdi dir="ltr">{balance.due.length === 0 ? formatMinor("0", "MAD", locale) : balance.due.map((item) => formatMinor(item.amountMinor, item.currency, locale)).join(" + ")}</bdi>, ...(balance.due.length === 0 ? { note: tr("Rien à payer", "لا شيء مستحق") } : {}), tone: "coral", Icon: Coins },
        { id: "next", label: tr("À payer avant le", "الأداء قبل"), value: balance.nextDueOn ? <bdi>{formatDateCasablanca(balance.nextDueOn, locale)}</bdi> : tr("Aucune échéance", "لا أجل"), tone: "peach", Icon: CalendarClock },
        { id: "open", label: tr("Factures à payer", "فواتير للأداء"), value: open.length, tone: "violet", Icon: FileText },
      ]} />
      {balance.overdue ? <p role="alert" className="client-access-note">{m.overdueHold}</p> : null}
      <LedgerCycleNav locale={locale} query={query} active={kind} />
      {kind === "pre-releve" ? (dashboard.payables.length === 0
        ? <WorkspaceEmpty Icon={ScrollText} title={m.empty} detail={tr("Une ligne apparaît ici quand un paiement de votre client est confirmé.", "يظهر سطر هنا عند تأكيد أداء من عميلكم.")} />
        : <Ledger id="ledger-payables" Icon={ScrollText} title={m.preReleve} detail={m.preReleveLead} locale={locale} head={[tr("Mission", "المهمة"), m.event, m.date, m.amount]} rows={dashboard.payables.map((row) => (
            <tr key={row.id}>
              <td>{(row.missionId && missionNames[row.missionId]) || tr("Mission non précisée", "مهمة غير محددة")}{row.missionId && missionClients[row.missionId] ? <small className="ws-cell-note"><bdi>{missionClients[row.missionId]}</bdi></small> : null}</td>
              <td>{eventLabel(row.eventType, m)}</td>
              <td>{formatDateCasablanca(row.occurredOn, locale)}</td>
              <td>{money(row.totalDueMinor, row.currency)}</td>
            </tr>
          ))} />) : null}
      {kind === "factures" ? (dashboard.invoices.length === 0
        ? <WorkspaceEmpty Icon={FileText} title={m.empty} detail={tr("Matricia émet une facture par mois quand vos clients vous ont payé.", "تصدر ماتريسيا فاتورة كل شهر عندما يؤدي لكم عملاؤكم.")} />
        : <Ledger id="ledger-invoices" Icon={FileText} title={m.facturesMatricia} detail={m.facturesMatriciaLead} locale={locale} head={[m.number, m.due, m.amount, m.outstanding, m.status]} rows={dashboard.invoices.map((row) => (
            <tr key={row.id}>
              <td>{invoiceLink(row.id, row.number)}</td>
              <td>{formatDateCasablanca(row.dueOn, locale)}</td>
              <td>{money(row.totalMinor, row.currency)}</td>
              <td>{money(row.outstandingMinor, row.currency)}</td>
              <td>{status(row.paymentStatus, row.outstandingMinor === "0")}</td>
            </tr>
          ))} />) : null}
      {kind === "echeancier" ? <Schedule locale={locale} dashboard={dashboard} m={m} open={open} money={money} invoiceLink={invoiceLink} status={status} planKey={balance.planEligible ? planKey : undefined} /> : null}
      {kind === "commissions" ? (receipts.length === 0
        ? <WorkspaceEmpty Icon={Receipt} title={m.empty} detail={tr("Un reçu est ajouté après le paiement de chaque facture de commission.", "يضاف إيصال بعد أداء كل فاتورة عمولة.")} />
        : <Ledger id="ledger-receipts" Icon={Receipt} title={m.commissionsTitle} detail={m.commissionsLead} locale={locale} head={[m.receipt, m.invoice, m.commission, m.tax, m.date]} rows={receipts.map((row) => (
            <tr key={row.id}>
              <td><bdi>{row.reference}</bdi></td>
              <td>{invoiceLink(row.invoiceId, row.invoiceNumber)}</td>
              <td>{money(row.commissionMinor, row.currency)}</td>
              <td>{money(row.taxMinor, row.currency)}</td>
              <td><bdi>{formatDateTimeCasablanca(row.recordedAt, locale)}</bdi></td>
            </tr>
          ))} />) : null}
    </main>
  );
}

/** Dates to pay, agreed plans and payments already recorded. An empty list is not drawn. */
function Schedule({ locale, dashboard, m, open, money, invoiceLink, status, planKey }: {
  locale: Locale;
  dashboard: BillingDashboard;
  m: BillingMessages;
  open: BillingDashboard["invoices"];
  money: (value: string, currency: string) => ReactNode;
  invoiceLink: (id: string, number: string) => ReactNode;
  status: (value: string, settled: boolean) => ReactNode;
  planKey?: string | undefined;
}) {
  const ar = locale === "ar", tr = (fr: string, arabic: string) => (ar ? arabic : fr);
  return (
    <>
      {open.length === 0 ? <WorkspaceEmpty Icon={CalendarRange} title={tr("Aucune échéance à venir", "لا أجل قادم")} detail={tr("Vous n’avez aucune facture Matricia à payer.", "ليست لديكم أي فاتورة ماتريسيا للأداء.")} />
        : <Ledger id="ledger-schedule" Icon={CalendarClock} title={tr("À payer", "للأداء")} detail={m.echeancierLead} locale={locale} head={[m.invoice, m.dueSoon, m.outstanding, m.status]} rows={open.map((row) => (
            <tr key={row.id}>
              <td>{invoiceLink(row.id, row.number)}</td>
              <td>{formatDateCasablanca(row.dueOn, locale)}</td>
              <td>{money(row.outstandingMinor, row.currency)}</td>
              <td>{status(row.paymentStatus, false)}</td>
            </tr>
          ))} />}
      {planKey ? (
        <WorkspaceDisclosure Icon={CalendarRange} tone="peach" title={m.requestPlan} detail={m.planHint}>
          <SchedulePlanForm dashboard={dashboard} locale={locale} m={m} keyValue={planKey} />
        </WorkspaceDisclosure>
      ) : null}
      {dashboard.paymentPlans.length > 0 ? <Ledger id="ledger-plans" Icon={CalendarRange} title={m.paymentPlans} locale={locale} head={[m.invoice, m.status, m.installment]} rows={dashboard.paymentPlans.map((plan) => (
        <tr key={plan.id}>
          <td><bdi>{plan.invoiceNumber}</bdi></td>
          <td>{workflowStatusLabel(plan.status, locale)}</td>
          <td>{plan.installments.map((item) => <span key={`${item.dueOn}-${item.amountMinor}`} className="block">{formatDateCasablanca(item.dueOn, locale)} · {plan.currency ? money(item.amountMinor, plan.currency) : tr("Montant indisponible : devise de la facture non chargée", "المبلغ غير متاح: عملة الفاتورة غير محملة")}</span>)}</td>
        </tr>
      ))} /> : null}
      {dashboard.payments.length > 0 ? <Ledger id="ledger-payments" Icon={Coins} title={tr("Paiements enregistrés", "المدفوعات المسجلة")} locale={locale} head={[m.reference, m.paidOn, m.amount]} rows={dashboard.payments.map((row) => (
        <tr key={row.id}>
          <td><bdi>{row.reference}</bdi></td>
          <td>{formatDateCasablanca(row.paidOn, locale)}</td>
          <td>{money(row.amountMinor, row.currency)}</td>
        </tr>
      ))} /> : null}
    </>
  );
}
