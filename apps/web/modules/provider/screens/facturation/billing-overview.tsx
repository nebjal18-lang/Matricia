import Link from "next/link";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import { formatMinor } from "@/modules/provider/data/billing/model";
import type { MatriciaBalance } from "@/modules/provider/data/billing/matricia-balance";
import { totalReceivables, type ClientReceivable } from "@/modules/provider/data/billing/client-receivables";
import { billingCycleSteps, currentBillingCycleStep, daysUntil, type BillingCycleStep } from "@/modules/provider/data/billing/cycle";

const stepCopy: Record<BillingCycleStep, { fr: [string, string]; ar: [string, string] }> = {
  pre_statement: { fr: ["Pré-relevé", "En fin de mois, Matricia liste vos commissions ligne par ligne."], ar: ["الكشف الأولي", "في نهاية الشهر تسرد ماتريسيا عمولاتكم سطرا بسطر."] },
  dispute: { fr: ["Contestation", "Vous pouvez contester une ligne jusqu’à la date indiquée."], ar: ["الاعتراض", "يمكنكم الاعتراض على سطر إلى غاية التاريخ المحدد."] },
  invoice: { fr: ["Relevé et facture", "Matricia émet le relevé officiel et la facture (HT, TVA, TTC)."], ar: ["الكشف والفاتورة", "تصدر ماتريسيا الكشف الرسمي والفاتورة."] },
  payment: { fr: ["7 jours pour payer", "Virement avec le numéro de facture en référence, puis « J’ai payé »."], ar: ["7 أيام للأداء", "تحويل بنكي برقم الفاتورة كمرجع ثم «أديت»."] },
  reminders: { fr: ["Rappels", "Rappels à J+4, J+6 et J+7 si le solde reste dû."], ar: ["التذكيرات", "تذكيرات في اليوم 4 و6 و7 إذا بقي المبلغ مستحقا."] },
  restriction: { fr: ["Restriction", "À J+8 sans paiement : plus de nouvelles demandes, missions en cours conservées."], ar: ["التقييد", "في اليوم 8 بدون أداء: لا طلبات جديدة مع الحفاظ على المهام الجارية."] },
};

/** "Argent" in two columns: what clients owe me, what I owe Matricia, and the monthly cycle. */
export function ProviderBillingOverview({ locale, query, balance, receivables, canDeclare, today }: {
  locale: Locale;
  query: string;
  balance: MatriciaBalance | null;
  /** Per mission: contract price minus declared receipts; null when unreadable. */
  receivables: readonly ClientReceivable[] | null;
  canDeclare: boolean;
  today: string;
}) {
  const ar = locale === "ar";
  const tr = (fr: string, arabic: string) => (ar ? arabic : fr);
  const base = `/${locale}/sous-traitant/facturation`;
  const owed = balance && balance.due.length > 0 ? balance.due.map((item) => formatMinor(item.amountMinor, item.currency, locale)).join(" + ") : null;
  const current = currentBillingCycleStep(balance, today);
  const days = balance?.nextDueOn ? daysUntil(balance.nextDueOn, today) : null;
  return (
    <>
      <div className="provider-money-columns">
        <section className="client-card provider-money-column" aria-labelledby="money-clients-title">
          <h2 id="money-clients-title">{tr("Mes clients me doivent", "ما يدين لي به العملاء")}</h2>
          <p className="provider-money-figure">{receivables === null
            ? tr("Information indisponible pour le moment.", "المعلومة غير متاحة حاليا.")
            : receivables.length === 0
              ? tr("Rien à encaisser : tous vos contrats sont encaissés.", "لا شيء للتحصيل: كل عقودكم محصلة.")
              : totalReceivables(receivables).map((item) => formatMinor(item.amountMinor, item.currency, locale)).join(" + ")}</p>
          {receivables && receivables.length > 0 ? (
            <ul className="provider-money-list">
              {receivables.slice(0, 5).map((row) => (
                <li key={row.missionId}>
                  <span>
                    <strong>{row.label}</strong>
                    <small>{tr(`Reste ${formatMinor(row.remainingMinor, row.currency, locale)} sur ${formatMinor(row.contractedMinor, row.currency, locale)}`, `المتبقي ${formatMinor(row.remainingMinor, row.currency, locale)} من ${formatMinor(row.contractedMinor, row.currency, locale)}`)}{row.billableNow ? "" : tr(" · à facturer après la réception", " · للفوترة بعد الاستلام")}</small>
                  </span>
                  {row.billableNow ? <HashAwareLink href={`${base}${query ? `${query}&` : "?"}mission=${row.missionId}#provider-client-receipt`} className="client-text-link">{tr("Déclarer l’encaissement", "التصريح بالتحصيل")}</HashAwareLink> : null}
                </li>
              ))}
            </ul>
          ) : null}
          <p>{tr("Quand votre client vous paie, déclarez l’encaissement : il sert de base à la commission Matricia.", "عندما يؤدي العميل، صرحوا بالتحصيل: هو أساس عمولة ماتريسيا.")}</p>
          {canDeclare
            ? <HashAwareLink href={`${base}${query}#provider-client-receipt`} className="client-ghost-link">{tr("Déclarer un encaissement client", "التصريح بتحصيل من العميل")}</HashAwareLink>
            : <p className="text-sm text-muted-foreground">{tr("Disponible dès qu’une mission est en cours ou terminée.", "متاح عند وجود مهمة جارية أو منتهية.")}</p>}
        </section>
        <section className="client-card provider-money-column" aria-labelledby="money-matricia-title">
          <h2 id="money-matricia-title">{tr("Je dois à Matricia", "ما أدين به لماتريسيا")}</h2>
          <p className="provider-money-figure">{balance === null
            ? tr("Information indisponible pour le moment.", "المعلومة غير متاحة حاليا.")
            : owed
              ? `${owed}${balance.nextDueOn ? tr(` · à payer avant le ${formatDateCasablanca(balance.nextDueOn, locale)}`, ` · قبل ${formatDateCasablanca(balance.nextDueOn, locale)}`) : ""}`
              : tr("Rien à payer à Matricia.", "لا شيء مستحق لماتريسيا.")}</p>
          {owed && days !== null ? <p role={balance?.overdue ? "alert" : undefined}>{balance?.overdue
            ? tr("Échéance dépassée : réglez maintenant pour recevoir à nouveau des demandes.", "تجاوزتم الأجل: أدوا الآن لاستقبال الطلبات من جديد.")
            : tr(`Il reste ${days} jour${days > 1 ? "s" : ""}. Un paiement partiel ne repousse pas l’échéance.`, `بقي ${days} يوم. الأداء الجزئي لا يؤجل الأجل.`)}</p> : null}
          <details className="provider-money-howto">
            <summary>{tr("Comment payer Matricia ?", "كيف أؤدي لماتريسيا؟")}</summary>
            <ol>
              <li>{tr("Matricia ne prélève jamais sur votre compte : vous payez vous-même, par virement.", "لا تقتطع ماتريسيا أبدا من حسابكم: تؤدون بأنفسكم عبر تحويل.")}</li>
              <li>{tr("Indiquez le numéro de la facture Matricia comme référence du virement.", "اذكروا رقم فاتورة ماتريسيا كمرجع للتحويل.")}</li>
              <li>{tr("Cliquez sur « J’ai payé » et joignez la preuve du virement. Finance la valide, puis le solde se met à jour.", "اضغطوا «أديت» وأرفقوا إثبات التحويل. تتحقق المالية ثم يُحدَّث الرصيد.")}</li>
              <li>{tr("Besoin d’étaler ? Demandez un échéancier : il ne couvre que le montant accepté.", "تحتاجون للتقسيط؟ اطلبوا جدولا: لا يغطي إلا المبلغ المقبول.")}</li>
            </ol>
          </details>
          <div className="provider-money-actions">
            {owed ? <HashAwareLink href={`${base}${query}#provider-payment-proof`} className="client-ghost-link">{tr("J’ai payé — déclarer mon paiement", "أديت — التصريح بالأداء")}</HashAwareLink> : null}
            <Link href={`${base}/factures-matricia${query}`} className="client-text-link">{tr("Mes factures Matricia", "فواتير ماتريسيا")}</Link>
            <Link href={`${base}/pre-releve${query}`} className="client-text-link">{tr("Relevé du mois (contester une ligne)", "كشف الشهر (الاعتراض على سطر)")}</Link>
            <Link href={`${base}/echeancier${query}`} className="client-text-link">{tr("Échéancier", "جدول الأداء")}</Link>
          </div>
          <p className="provider-money-tax">{tr("La commission est facturée HT + TVA = TTC. La TVA est calculée ligne par ligne par le moteur fiscal de Matricia selon la règle en vigueur ; une pénalité contractuelle apparaît sur une ligne séparée. Votre ICE et votre IF figurent sur la facture : vérifiez-les dans", "تفوتر العمولة دون ضريبة + الضريبة = المجموع. تحسب الضريبة سطرا بسطر عبر المحرك الضريبي لماتريسيا حسب القاعدة الجاري بها العمل؛ وتظهر الغرامة التعاقدية في سطر مستقل. يظهر رقم ICE وIF على الفاتورة: تحققوا منهما في")} <Link href={`/${locale}/sous-traitant/identite${query}`} className="client-text-link">{tr("Identité juridique", "الهوية القانونية")}</Link>.</p>
        </section>
      </div>
      <section className="client-card provider-money-cycle" aria-labelledby="money-cycle-title">
        <h2 id="money-cycle-title">{tr("Le cycle mensuel avec Matricia", "الدورة الشهرية مع ماتريسيا")}</h2>
        <ol className="provider-cycle">
          {billingCycleSteps.map((step) => {
            const [title, text] = ar ? stepCopy[step].ar : stepCopy[step].fr;
            return (
              <li key={step} aria-current={step === current ? "step" : undefined} data-current={step === current ? "true" : undefined}>
                <strong>{title}</strong>
                <span>{text}</span>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
