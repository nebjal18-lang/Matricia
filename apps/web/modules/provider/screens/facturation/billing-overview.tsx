import Link from "@/modules/shared/ui/intent-link";
import { CalendarClock,Coins,FileText,HandCoins,Repeat,Wallet } from "lucide-react";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading,type WorkspaceFigure } from "@/modules/shared/ui/workspace-figures";
import { formatMinor,type BillingDashboard } from "@/modules/provider/data/billing/model";
import type { MatriciaBalance } from "@/modules/provider/data/billing/matricia-balance";
import { totalReceivables,type ClientReceivable } from "@/modules/provider/data/billing/client-receivables";
import { billingCycleSteps,currentBillingCycleStep,daysUntil,type BillingCycleStep } from "@/modules/provider/data/billing/cycle";

const stepCopy: Record<BillingCycleStep, { fr: [string, string]; ar: [string, string] }> = {
  pre_statement: { fr: ["Relevé du mois", "En fin de mois, Matricia liste vos commissions ligne par ligne."], ar: ["كشف الشهر", "في نهاية الشهر تسرد ماتريسيا عمولاتكم سطرا بسطر."] },
  dispute: { fr: ["Contestation", "Vous pouvez contester une ligne jusqu’à la date indiquée."], ar: ["الاعتراض", "يمكنكم الاعتراض على سطر إلى غاية التاريخ المحدد."] },
  invoice: { fr: ["Facture", "Matricia émet la facture : hors taxes, TVA et total."], ar: ["الفاتورة", "تصدر ماتريسيا الفاتورة: دون الضريبة والضريبة والمجموع."] },
  payment: { fr: ["7 jours pour payer", "Faites un virement avec le numéro de la facture, puis déclarez-le ici."], ar: ["7 أيام للأداء", "قوموا بالتحويل مع رقم الفاتورة ثم صرحوا به هنا."] },
  reminders: { fr: ["Rappels", "Trois rappels, 4, 6 et 7 jours après l’émission, si le solde reste dû."], ar: ["التذكيرات", "ثلاثة تذكيرات بعد 4 و6 و7 أيام من الإصدار إذا بقي المبلغ مستحقا."] },
  restriction: { fr: ["Restriction", "Le 8e jour sans paiement : plus de nouvelles demandes. Vos missions en cours continuent."], ar: ["التقييد", "في اليوم 8 بدون أداء: لا طلبات جديدة. تستمر مهامكم الجارية."] },
};

/** Money at a glance: what clients owe me, what I owe Matricia, my Matricia invoices, then how the month works. */
export function ProviderBillingOverview({ locale, query, balance, receivables, invoices = [], canDeclare, today }: {
  locale: Locale;
  query: string;
  balance: MatriciaBalance | null;
  /** Per mission: contract price minus declared receipts; null when unreadable. */
  receivables: readonly ClientReceivable[] | null;
  invoices?: BillingDashboard["invoices"];
  canDeclare: boolean;
  today: string;
}) {
  const ar = locale === "ar";
  const tr = (fr: string, arabic: string) => (ar ? arabic : fr);
  const base = `/${locale}/sous-traitant/facturation`;
  const money = (rows: readonly { amountMinor: string; currency: string }[]) => <bdi dir="ltr">{rows.map((item) => formatMinor(item.amountMinor, item.currency, locale)).join(" + ")}</bdi>;
  const unavailable = tr("Information indisponible pour le moment.", "المعلومة غير متاحة حاليا.");
  const owed = Boolean(balance && balance.due.length > 0);
  const days = balance?.nextDueOn ? daysUntil(balance.nextDueOn, today) : null;
  const current = currentBillingCycleStep(balance, today);
  const waiting = receivables && receivables.length > 0 ? totalReceivables(receivables) : [];
  const figures: WorkspaceFigure[] = [
    { id: "clients", label: tr("Mes clients me doivent", "ما يدين لي به العملاء"), value: receivables === null ? "—" : waiting.length ? money(waiting) : formatMinor("0", "MAD", locale), note: receivables === null ? unavailable : waiting.length ? tr(`${receivables.length} mission${receivables.length > 1 ? "s" : ""}`, `${receivables.length} مهمة`) : tr("Tout est encaissé", "كل شيء محصل"), tone: "mint", Icon: HandCoins },
    { id: "matricia", label: tr("Je dois à Matricia", "ما أدين به لماتريسيا"), value: balance === null ? "—" : owed ? money(balance.due) : formatMinor("0", "MAD", locale), note: balance === null ? unavailable : owed ? undefined : tr("Rien à payer", "لا شيء مستحق"), tone: "coral", Icon: Coins },
    { id: "due", label: tr("À payer avant le", "الأداء قبل"), value: owed && balance?.nextDueOn ? <bdi>{formatDateCasablanca(balance.nextDueOn, locale)}</bdi> : tr("Aucune échéance", "لا أجل"), ...(owed && days !== null ? { note: balance?.overdue ? tr("Échéance dépassée", "تجاوزتم الأجل") : tr(`Il reste ${days} jour${days > 1 ? "s" : ""}`, `بقي ${days} يوم`) } : {}), tone: "peach", Icon: CalendarClock },
  ];
  return (
    <div className="client-page client-stack">
      <WorkspaceFigures title={tr("Mon argent", "أموالي")} items={figures} />
      {balance?.overdue ? <p role="alert" className="client-access-note">{tr("Échéance dépassée : réglez maintenant pour recevoir à nouveau des demandes.", "تجاوزتم الأجل: أدوا الآن لاستقبال الطلبات من جديد.")}</p> : null}
      <div className="ws-pair">
        <section className="client-card" aria-labelledby="money-clients-title">
          <WorkspaceHeading id="money-clients-title" Icon={Wallet} tone="mint" title={tr("À encaisser chez mes clients", "للتحصيل من عملائي")} detail={tr("Quand un client vous paie, déclarez-le : c’est la base de la commission.", "عندما يؤدي عميل صرحوا بذلك: هو أساس العمولة.")} />
          {receivables === null ? <p role="alert">{unavailable}</p> : receivables.length === 0 ? <p role="status">{tr("Rien à encaisser : tous vos contrats sont encaissés.", "لا شيء للتحصيل: كل عقودكم محصلة.")}</p> : (
            <ul className="client-feed">
              {receivables.slice(0, 5).map((row) => (
                <li key={row.missionId}>
                  <span><strong>{row.label}</strong><small>{tr("Reste", "المتبقي")} <bdi dir="ltr">{formatMinor(row.remainingMinor, row.currency, locale)}</bdi> {tr("sur", "من")} <bdi dir="ltr">{formatMinor(row.contractedMinor, row.currency, locale)}</bdi>{row.billableNow ? "" : tr(" · à facturer après la réception", " · للفوترة بعد الاستلام")}</small></span>
                  {row.billableNow ? <HashAwareLink href={`${base}${query ? `${query}&` : "?"}mission=${row.missionId}#provider-client-receipt`} className="client-ghost-link">{tr("Déclarer l’encaissement", "التصريح بالتحصيل")}</HashAwareLink> : null}
                </li>
              ))}
            </ul>
          )}
          {receivables && receivables.length > 5 ? <p>{tr(`${receivables.length - 5} autre(s) mission(s) à encaisser.`, `${receivables.length - 5} مهام أخرى للتحصيل.`)}</p> : null}
          {canDeclare ? null : <p>{tr("Vous pourrez déclarer un encaissement dès qu’une mission est en cours ou terminée.", "يمكنكم التصريح بتحصيل عند وجود مهمة جارية أو منتهية.")}</p>}
        </section>
        <section className="client-card" aria-labelledby="money-matricia-title">
          <WorkspaceHeading id="money-matricia-title" Icon={FileText} tone="coral" title={tr("Mes factures Matricia", "فواتير ماتريسيا")} detail={tr("La commission sur vos missions, facturée chaque mois.", "العمولة على مهامكم، تُفوتر كل شهر.")} />
          {invoices.length === 0 ? <p role="status">{tr("Aucune facture pour le moment.", "لا توجد فواتير حاليا.")}</p> : (
            <div className="client-table-wrap">
              <table className="client-space-table">
                <thead><tr><th scope="col">{tr("Facture", "الفاتورة")}</th><th scope="col">{tr("Échéance", "الأجل")}</th><th scope="col">{tr("Reste à payer", "المتبقي")}</th><th scope="col">{tr("État", "الحالة")}</th></tr></thead>
                <tbody>{invoices.slice(0, 5).map((row) => <tr key={row.id}><td><Link href={`${base}/${row.id}${query}`} className="client-text-link"><bdi>{row.number}</bdi></Link></td><td>{formatDateCasablanca(row.dueOn, locale)}</td><td><bdi dir="ltr">{formatMinor(row.outstandingMinor, row.currency, locale)}</bdi></td><td><span className="client-status-chip" data-tone={row.outstandingMinor === "0" ? "mint" : row.paymentStatus === "OVERDUE" ? "coral" : "peach"}>{workflowStatusLabel(row.paymentStatus, locale)}</span></td></tr>)}</tbody>
              </table>
            </div>
          )}
          <div className="ws-actions">
            {owed ? <HashAwareLink href={`${base}${query}#provider-payment-proof`} className="client-cta">{tr("J’ai payé Matricia", "أديت لماتريسيا")}</HashAwareLink> : null}
            <Link href={`${base}/factures-matricia${query}`} className="client-ghost-link">{tr("Toutes mes factures", "كل فواتيري")}</Link>
            <Link href={`${base}/pre-releve${query}`} className="client-ghost-link">{tr("Relevé du mois", "كشف الشهر")}</Link>
          </div>
        </section>
      </div>
      <WorkspaceDisclosure Icon={Repeat} tone="peach" title={tr("Comment se passe un mois avec Matricia", "كيف يمر الشهر مع ماتريسيا")} detail={tr("Matricia ne prélève jamais sur votre compte : vous payez vous-même.", "لا تقتطع ماتريسيا أبدا من حسابكم: تؤدون بأنفسكم.")}>
        <ol className="ws-timeline">
          {billingCycleSteps.map((step) => { const [title, text] = ar ? stepCopy[step].ar : stepCopy[step].fr; return <li key={step} aria-current={step === current ? "step" : undefined} data-state={step === current ? "current" : "todo"}><strong>{title}</strong><small>{text}</small></li>; })}
        </ol>
        <p>{tr("Votre ICE et votre IF figurent sur chaque facture.", "يظهر رقما ICE وIF على كل فاتورة.")} <Link href={`/${locale}/sous-traitant/identite${query}`} className="client-text-link">{tr("Vérifier mon identité juridique", "التحقق من هويتي القانونية")}</Link></p>
      </WorkspaceDisclosure>
    </div>
  );
}
