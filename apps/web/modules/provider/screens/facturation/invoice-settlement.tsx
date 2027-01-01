import Link from "@/modules/shared/ui/intent-link";
import { CalendarClock,CheckCircle2,Coins,Download,FileText,HandCoins,ListChecks,MessageSquare,PackageCheck,Repeat } from "lucide-react";
import type { ReactNode } from "react";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { ProviderInvoiceDossier } from "@/modules/provider/data/billing/dossier";
import { formatMinor,type BillingDashboard } from "@/modules/provider/data/billing/model";
import { formatBasisPointsExact } from "@/modules/provider/data/quotes/model";

/** One Matricia invoice: what is left to pay, how to pay it, what it charges, its documents. */
export function InvoiceSettlementWorkbench({ locale, query, invoice, dossier, missionNames = {}, paymentForm }: {
  locale: Locale;
  query: string;
  invoice: BillingDashboard["invoices"][number];
  dossier: ProviderInvoiceDossier | null;
  missionNames?: Record<string, string>;
  /** Declaration of the transfer for this invoice; null once nothing is owed. */
  paymentForm?: ReactNode;
}) {
  const ar = locale === "ar", tr = (fr: string, arabic: string) => (ar ? arabic : fr);
  const base = `/${locale}/sous-traitant`;
  const money = (value: string) => <bdi dir="ltr">{formatMinor(value, invoice.currency, locale)}</bdi>;
  const settled = invoice.outstandingMinor === "0", overdue = invoice.paymentStatus === "OVERDUE";
  const rates = dossier ? [...new Set(dossier.source.tax_rule_snapshot.map((rule) => formatBasisPointsExact(rule.rate_basis_points)))] : [];
  return (
    <main className="client-page client-stack provider-workbench provider-invoice-settlement">
      <p className="provider-breadcrumb"><Link href={`${base}/facturation${query}`} className="client-text-link">{tr("Retour à la facturation", "العودة إلى الفوترة")}</Link></p>
      <WorkspaceFigures title={tr("Cette facture en bref", "ملخص هذه الفاتورة")} items={[
        { id: "total", label: tr("Total TTC", "المجموع مع الضريبة"), value: money(invoice.totalMinor), tone: "violet", Icon: FileText },
        { id: "paid", label: tr("Déjà payé", "المؤدى"), value: money(invoice.paidMinor), tone: "mint", Icon: HandCoins },
        { id: "left", label: tr("Reste à payer", "المتبقي"), value: money(invoice.outstandingMinor), tone: "coral", Icon: Coins },
        { id: "due", label: tr("À payer avant le", "الأداء قبل"), value: <bdi>{formatDateCasablanca(invoice.dueOn, locale)}</bdi>, note: workflowStatusLabel(invoice.paymentStatus, locale), tone: "peach", Icon: CalendarClock },
      ]} />
      {dossier?.replacedBy ? <p role="status" className="client-access-note">{tr("Cette facture a été annulée par un avoir et remplacée.", "أُلغيت هذه الفاتورة بإشعار دائن وعُوضت.")} <Link className="client-text-link" href={`${base}/facturation/${dossier.replacedBy.replacement_invoice_id}${query}`}>{tr("Voir la nouvelle facture", "عرض الفاتورة الجديدة")}</Link></p> : null}
      {dossier?.correction ? <p role="status" className="client-access-note">{tr("Cette facture corrige une facture précédente.", "تصحح هذه الفاتورة فاتورة سابقة.")} <Link className="client-text-link" href={`${base}/facturation/${dossier.correction.original_invoice_id}${query}`}>{tr("Voir la facture d’origine", "عرض الفاتورة الأصلية")}</Link></p> : null}
      <section className="provider-workbench-layout">
        <div className="provider-workbench-main client-stack">
          <article className="client-card" aria-labelledby="invoice-pay-title">
            {settled ? <WorkspaceHeading id="invoice-pay-title" Icon={CheckCircle2} tone="mint" title={tr("Rien à payer", "لا شيء للأداء")} detail={tr("Cette facture est réglée.", "سُددت هذه الفاتورة.")} /> : (
              <>
                <WorkspaceHeading id="invoice-pay-title" Icon={Coins} tone="coral" title={overdue ? tr("Échéance dépassée : payez maintenant", "تجاوزتم الأجل: أدوا الآن") : tr("Payer cette facture", "أداء هذه الفاتورة")} detail={tr(`Faites un virement avec la référence ${invoice.number}, puis déclarez-le ici avec sa preuve.`, `قوموا بالتحويل بالمرجع ${invoice.number} ثم صرحوا به هنا مع الإثبات.`)} />
                {paymentForm}
                <p className="client-access-note">{tr("Votre déclaration ne vaut pas encaissement : Finance vérifie la preuve, puis le solde se met à jour.", "تصريحكم ليس تحصيلا: تتحقق المالية من الإثبات ثم يُحدَّث الرصيد.")}</p>
              </>
            )}
          </article>
          {dossier ? (
            <article className="client-card" aria-labelledby="invoice-lines-title">
              <WorkspaceHeading id="invoice-lines-title" Icon={ListChecks} title={tr("Ce que cette facture compte", "ما تشمله هذه الفاتورة")} detail={`${tr("Période du", "الفترة من")} ${formatDateCasablanca(dossier.statement.period_start, locale)} ${tr("au", "إلى")} ${formatDateCasablanca(dossier.statement.period_end, locale)}`} />
              <div className="client-table-wrap" role="region" aria-labelledby="invoice-lines-title" tabIndex={0}>
                <table className="client-space-table">
                  <thead><tr><th scope="col">{tr("Mission", "المهمة")}</th><th scope="col">{tr("Motif", "السبب")}</th><th scope="col">{tr("HT", "دون الضريبة")}</th><th scope="col">{tr("TVA", "الضريبة")}</th><th scope="col">{tr("TTC", "المجموع")}</th></tr></thead>
                  <tbody>{dossier.lines.map((line) => {
                    const proof = dossier.receiptProofs.find((row) => row.payable_event_id === line.payable_event_id);
                    return (
                      <tr key={line.id}>
                        <td><Link className="client-text-link" href={`${base}/missions/${line.event.mission_id}${query}`}>{missionNames[line.event.mission_id] ?? tr("Voir la mission", "عرض المهمة")}</Link></td>
                        <td>{workflowStatusLabel(line.event.event_type, locale)}<small className="block">{formatDateCasablanca(line.event.occurred_on, locale)}{proof ? <> · <a className="client-text-link" href={`/api/provider/receipt-proofs/${proof.id}`} title={proof.original_file_name}>{tr("Justificatif", "المستند")}</a></> : null}</small></td>
                        <td>{money(line.subtotal_minor)}</td><td>{money(line.tax_minor)}</td><td>{money(line.total_minor)}</td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
              <dl className="ws-lines">
                <div><dt>{tr("Total HT", "دون الضريبة")}</dt><dd>{money(dossier.source.subtotal_minor)}</dd></div>
                <div><dt>{tr("TVA", "الضريبة")}{rates.length ? ` (${rates.join(" %, ")} %)` : ""}</dt><dd>{money(dossier.source.tax_minor)}</dd></div>
                <div><dt>{tr("Total TTC", "المجموع مع الضريبة")}</dt><dd>{money(invoice.totalMinor)}</dd></div>
              </dl>
            </article>
          ) : <p role="alert" className="client-card">{tr("Le détail de cette facture est indisponible. Réessayez dans un instant.", "تفاصيل هذه الفاتورة غير متاحة. أعيدوا المحاولة بعد لحظات.")}</p>}
          {dossier && dossier.deliveries.length > 0 ? (
            <WorkspaceDisclosure Icon={PackageCheck} tone="mint" title={`${tr("Livraisons de ces missions", "تسليمات هذه المهام")} (${dossier.deliveries.length})`}>
              <ul className="client-feed">{dossier.deliveries.map((delivery) => <li key={delivery.id}><span><strong>{ar ? delivery.label_ar : delivery.label_fr}</strong></span><span className="client-status-chip" data-tone="mint">{workflowStatusLabel(delivery.status, locale)}</span></li>)}</ul>
            </WorkspaceDisclosure>
          ) : null}
          {dossier?.creditTransfers?.length ? (
            <WorkspaceDisclosure Icon={Repeat} tone="peach" title={tr("Paiements réaffectés", "مدفوعات أعيد تخصيصها")} detail={tr("Un paiement déjà enregistré a été affecté à cette facture.", "خُصصت دفعة مسجلة سابقا لهذه الفاتورة.")}>
              <ul className="client-feed">{dossier.creditTransfers.map((transfer) => <li key={transfer.id}><span>{money(transfer.amount_minor)}</span></li>)}</ul>
            </WorkspaceDisclosure>
          ) : null}
        </div>
        <aside className="provider-workbench-rail client-stack">
          <article className="client-card" aria-labelledby="invoice-docs-title">
            <WorkspaceHeading id="invoice-docs-title" Icon={FileText} tone="violet" title={tr("Documents", "الوثائق")} detail={dossier ? `${tr("Émise le", "صدرت في")} ${formatDateCasablanca(dossier.source.issued_on, locale)}` : undefined} />
            {dossier?.editionStates?.invoice === "READY" ? <a className="client-ghost-link" href={`/api/provider/billing/invoice/${dossier.source.id}?locale=${locale}`}><Download className="size-4" aria-hidden />{tr("Facture (PDF)", "الفاتورة (PDF)")}</a> : <p role="status">{tr("Le PDF de la facture n’est pas encore prêt.", "ملف PDF للفاتورة غير جاهز بعد.")}</p>}
            {dossier?.editionStates?.statement === "READY" ? <a className="client-ghost-link" href={`/api/provider/billing/statement/${dossier.statement.id}?locale=${locale}`}><Download className="size-4" aria-hidden />{tr("Relevé (PDF)", "الكشف (PDF)")}</a> : null}
            {dossier?.originalArtifacts?.map((artifact) => <a className="client-ghost-link" key={artifact.id} href={`/api/provider/billing/invoice/${dossier.source.id}?originalArtifactId=${artifact.id}&locale=${artifact.locale}`}><Download className="size-4" aria-hidden />{tr("Document d’origine", "الوثيقة الأصلية")} ({artifact.locale === "ar" ? tr("arabe", "بالعربية") : tr("français", "بالفرنسية")})</a>)}
          </article>
          <article className="client-card" aria-labelledby="invoice-help-title">
            <WorkspaceHeading id="invoice-help-title" Icon={MessageSquare} tone="peach" title={tr("Un écart ?", "هل هناك فرق؟")} detail={tr("Contestez la ligne dans le relevé du mois, ou écrivez à l’assistance.", "اعترضوا على السطر في كشف الشهر أو راسلوا الدعم.")} />
            <Link href={`${base}/facturation/pre-releve${query}`} className="client-ghost-link">{tr("Ouvrir le relevé du mois", "فتح كشف الشهر")}</Link>
          </article>
        </aside>
      </section>
    </main>
  );
}
