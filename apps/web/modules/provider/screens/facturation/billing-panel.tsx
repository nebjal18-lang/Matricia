import { Banknote,CalendarRange,Coins,History } from "lucide-react";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { formatMinor,type BillingDashboard } from "@/modules/provider/data/billing/model";
import { ClientReceiptForm,MatriciaPaymentForm } from "./declaration-forms";
import { PagedBillingTable } from "./paged-history";
import { PendingBillingIntents } from "./pending-intents";
import { SchedulePlanForm } from "./schedule-plan-form";
import type { MissionOption } from "./options";
import type { BillingMessages } from "./messages";

/** What the sous-traitant can declare or ask, one folded form each, and the closed operations. */
export function BillingPanel({ dashboard: d, missions, locale, m, keys, preselected = null }: { dashboard: BillingDashboard; missions: MissionOption[]; locale: Locale; m: BillingMessages; keys: string[]; preselected?: { missionId: string; remainingMinor: string } | null }) {
  const ar = locale === "ar", tr = (fr: string, arabic: string) => (ar ? arabic : fr);
  const owes = d.invoices.some((invoice) => invoice.outstandingMinor !== "0");
  const history = d.statements.length + d.payments.length + d.allocations.length + d.creditNotes.length;
  return (
    <div className="client-stack">
      {d.invoices.some((invoice) => invoice.paymentStatus === "OVERDUE") ? <p role="alert" className="client-access-note">{m.overdueHold}</p> : null}
      <PendingBillingIntents items={d.pendingIntents ?? []} locale={locale} />
      <WorkspaceDisclosure Icon={Banknote} tone="mint" open={preselected ? true : undefined} title={tr("Déclarer un encaissement client", "التصريح بتحصيل من العميل")} detail={tr("Votre client vous a payé : le montant sert de base à la commission Matricia.", "أدى لكم العميل: المبلغ هو أساس عمولة ماتريسيا.")}>
        <ClientReceiptForm organizationId={d.organizationId} missions={missions} locale={locale} m={m} keyValue={keys[0]!} preselected={preselected} />
      </WorkspaceDisclosure>
      {owes ? (
        <>
          <WorkspaceDisclosure Icon={Coins} tone="coral" title={tr("Déclarer mon paiement à Matricia", "التصريح بأدائي لماتريسيا")} detail={tr("Après votre virement : joignez la preuve, Finance la vérifie.", "بعد التحويل: أرفقوا الإثبات وتتحقق منه المالية.")}>
            <MatriciaPaymentForm dashboard={d} locale={locale} m={m} keyValue={keys[3]!} />
          </WorkspaceDisclosure>
          <WorkspaceDisclosure Icon={CalendarRange} tone="peach" title={m.requestPlan} detail={tr("Payer une facture en plusieurs fois, si Matricia l’accepte.", "أداء فاتورة على دفعات إذا وافقت ماتريسيا.")}>
            <SchedulePlanForm dashboard={d} locale={locale} m={m} keyValue={keys[5]!} />
          </WorkspaceDisclosure>
        </>
      ) : null}
      {history > 0 ? (
        <WorkspaceDisclosure Icon={History} title={tr("Historique avec Matricia", "السجل مع ماتريسيا")} detail={tr("Relevés, paiements enregistrés et avoirs.", "الكشوف والمدفوعات المسجلة والإشعارات الدائنة.")}>
          {d.statements.length ? (
            <section className="client-stack"><h3>{m.statements}</h3>
              <PagedBillingTable locale={locale}>
                <thead><tr><th scope="col">{m.number}</th><th scope="col">{m.period}</th><th scope="col">{m.amount}</th></tr></thead>
                <tbody>{d.statements.map((row) => <tr key={row.id}><td>{row.editionStatus === "READY" ? <a className="client-text-link" href={`/api/provider/billing/statement/${row.id}?locale=${locale}`}><bdi>{row.number}</bdi></a> : <bdi>{row.number}</bdi>}</td><td>{formatDateCasablanca(row.periodStart, locale)} – {formatDateCasablanca(row.periodEnd, locale)}</td><td><bdi dir="ltr">{formatMinor(row.totalMinor, row.currency, locale)}</bdi></td></tr>)}</tbody>
              </PagedBillingTable>
            </section>
          ) : null}
          {d.payments.length ? (
            <section className="client-stack"><h3>{m.payments}</h3>
              <PagedBillingTable locale={locale}>
                <thead><tr><th scope="col">{m.reference}</th><th scope="col">{m.date}</th><th scope="col">{m.amount}</th><th scope="col">{m.invoice}</th></tr></thead>
                <tbody>{d.payments.map((row) => { const used = d.allocations.filter((allocation) => allocation.paymentReference === row.reference); return <tr key={row.id}><td><bdi>{row.reference}</bdi></td><td>{formatDateCasablanca(row.paidOn, locale)}</td><td><bdi dir="ltr">{formatMinor(row.amountMinor, row.currency, locale)}</bdi></td><td>{used.length ? used.map((allocation) => <bdi key={allocation.id} className="block">{allocation.invoiceNumber}</bdi>) : tr("Pas encore affecté", "لم يخصص بعد")}</td></tr>; })}</tbody>
              </PagedBillingTable>
            </section>
          ) : null}
          {d.creditNotes.length ? (
            <section className="client-stack"><h3>{m.creditNotes}</h3>
              <PagedBillingTable locale={locale}>
                <thead><tr><th scope="col">{m.number}</th><th scope="col">{m.invoice}</th><th scope="col">{m.amount}</th></tr></thead>
                <tbody>{d.creditNotes.map((row) => <tr key={row.id}><td>{row.editionStatus === "READY" ? <a className="client-text-link" href={`/api/provider/billing/credit_note/${row.id}?locale=${locale}`}><bdi>{row.number}</bdi></a> : <bdi>{row.number}</bdi>}</td><td><bdi>{row.invoiceNumber}</bdi></td><td><bdi dir="ltr">{formatMinor(row.totalMinor, row.currency, locale)}</bdi></td></tr>)}</tbody>
              </PagedBillingTable>
            </section>
          ) : null}
        </WorkspaceDisclosure>
      ) : null}
    </div>
  );
}
