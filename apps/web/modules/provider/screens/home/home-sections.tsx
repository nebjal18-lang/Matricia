import Link from "next/link";
import { Ban, FileText, Lightbulb, Lock } from "lucide-react";
import type { ProviderAdvice } from "@/modules/provider/data/home/advice";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ProviderBlocker } from "@/modules/provider/data/home/view-model";
import type { MatriciaBalance } from "@/modules/provider/data/billing/matricia-balance";
import { formatMinor } from "@/modules/provider/data/billing/model";
import { getEligibilityReason } from "@/modules/provider/screens/qualification/messages";
import { HomeCard, HomeGo, HomeRows } from "@/modules/shared/ui/home/home-parts";

const copy = {
  fr: {
    money: "Mon argent",
    moneyLead: "Ce que vos clients vous doivent et ce que vous devez à Matricia.",
    toReceive: "Mes clients me doivent",
    toReceiveNone: "Rien à encaisser pour le moment.",
    toPay: "À payer à Matricia",
    openMoney: "Voir mon argent",
    unknown: "—",
    matriciaNothing: "Aucun montant dû à Matricia.",
    matriciaNext: (date: string) => `Prochaine échéance : ${date}`,
    matriciaOverdue: "Un montant est en retard de paiement.",
    matriciaOpen: "Voir le détail",
    matriciaUnavailable: "Montant indisponible pour le moment.",
    unlocks: "Ce que la qualification vous ouvre",
    unlockItems: [
      "Recevoir les demandes compatibles avec vos services et vos zones.",
      "Envoyer des devis et signer des contrats avec les clients.",
      "Être payé et construire votre réputation sur des missions vérifiées.",
    ],
    restricted: "Activité restreinte",
    restrictedLead: "Vos missions en cours continuent. Les actions ci-dessous sont suspendues jusqu’au réexamen de votre dossier.",
    blocked: "Ce qui est bloqué",
    blockedOrganization: "Toute votre activité",
    why: "Pourquoi",
    how: "Comment demander un réexamen",
    howLead: "Régularisez les points indiqués, puis écrivez à Matricia depuis la page Contact pour demander le réexamen.",
    openQualification: "Régulariser mon dossier",
    askReview: "Écrire à Matricia",
    noBlocker: "Écrivez à Matricia pour connaître les points à régulariser.",
  },
  ar: {
    money: "مالي",
    moneyLead: "ما يدين لكم به العملاء وما تدينون به لماتريسيا.",
    toReceive: "ما يدين لي به العملاء",
    toReceiveNone: "لا شيء للتحصيل حاليا.",
    toPay: "للأداء لماتريسيا",
    openMoney: "عرض مالي",
    unknown: "—",
    matriciaNothing: "لا يوجد مبلغ مستحق لماتريسيا.",
    matriciaNext: (date: string) => `الأجل القادم: ${date}`,
    matriciaOverdue: "يوجد مبلغ متأخر الأداء.",
    matriciaOpen: "عرض التفاصيل",
    matriciaUnavailable: "المبلغ غير متاح حاليا.",
    unlocks: "ما يتيحه لكم التأهيل",
    unlockItems: [
      "تلقي الطلبات المتوافقة مع خدماتكم ومناطقكم.",
      "إرسال العروض وتوقيع العقود مع العملاء.",
      "تحصيل مستحقاتكم وبناء سمعتكم عبر مهام موثقة.",
    ],
    restricted: "نشاط مقيد",
    restrictedLead: "تستمر مهامكم الجارية. الإجراءات أدناه موقوفة إلى حين إعادة فحص ملفكم.",
    blocked: "ما هو موقوف",
    blockedOrganization: "كامل نشاطكم",
    why: "السبب",
    how: "كيف تطلبون إعادة الفحص",
    howLead: "سووا النقاط المشار إليها، ثم راسلوا ماتريسيا من صفحة الاتصال لطلب إعادة الفحص.",
    openQualification: "تسوية ملفي",
    askReview: "مراسلة ماتريسيا",
    noBlocker: "راسلوا ماتريسيا لمعرفة النقاط الواجب تسويتها.",
  },
} as const;

function formatDate(value: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : "fr-FR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
}

export function ProviderHomeMatricia({ locale, query, balance, receivables }: { locale: Locale; query: string; balance: MatriciaBalance | null | undefined; receivables?: { totals: Array<{ currency: string; amountMinor: string }> } | null }) {
  const c = copy[locale];
  // What clients still owe (contract price minus declared receipts), never the unpaid Matricia invoices.
  const toCollect = receivables ? receivables.totals.map((item) => formatMinor(item.amountMinor, item.currency, locale)).join(" · ") : null;
  return (
    <HomeCard id="provider-home-matricia" className="client-ov-money" title={c.money} lead={c.moneyLead}>
      <dl className="client-ov-facts">
        <div>
          <dt>{c.toReceive}</dt>
          {receivables === null || receivables === undefined ? <dd>{c.unknown}</dd> : toCollect ? <dd className="client-ov-amount">{toCollect}</dd> : <dd>{c.toReceiveNone}</dd>}
        </div>
        <div>
          <dt>{c.toPay}</dt>
          {balance === null || balance === undefined ? <dd role="status">{c.matriciaUnavailable}</dd> : balance.due.length === 0 ? <dd>{c.matriciaNothing}</dd> : (
            <>
              <dd className="client-ov-amount">{balance.due.map((item) => formatMinor(item.amountMinor, item.currency, locale)).join(" · ")}</dd>
              {balance.nextDueOn ? <dd><small>{c.matriciaNext(formatDate(balance.nextDueOn, locale))}</small></dd> : null}
              {balance.overdue ? <dd><small role="alert">{c.matriciaOverdue}</small></dd> : null}
            </>
          )}
        </div>
      </dl>
      <Link href={`/${locale}/sous-traitant/facturation${query}`} className="client-text-link">{c.openMoney}<HomeGo /></Link>
    </HomeCard>
  );
}

export function ProviderHomeUnlocks({ locale }: { locale: Locale }) {
  const c = copy[locale];
  return (
    <article className="client-card client-ov-unlocks provider-home-unlocks" aria-labelledby="provider-home-unlocks">
      <h2 id="provider-home-unlocks"><Lock className="size-4" aria-hidden />{c.unlocks}</h2>
      <ul>
        {c.unlockItems.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </article>
  );
}

export function ProviderHomeRestricted({ locale, query, blockers }: { locale: Locale; query: string; blockers: readonly ProviderBlocker[] }) {
  const c = copy[locale];
  return (
    <section className="client-card provider-home-restricted" aria-labelledby="provider-home-restricted">
      <header>
        <h2 id="provider-home-restricted"><Ban className="size-4" aria-hidden />{c.restricted}</h2>
        <p>{c.restrictedLead}</p>
      </header>
      <h3>{c.blocked}</h3>
      {blockers.length === 0 ? <p>{c.noBlocker}</p> : (
        <ul className="client-feed">
          {blockers.map((blocker, index) => (
            <li key={`${blocker.serviceLabel ?? "org"}-${index}`}>
              <span className="client-feed-icon" data-tone="peach"><FileText className="size-4" aria-hidden /></span>
              <span>
                <strong>{blocker.scope === "organization" ? c.blockedOrganization : blocker.serviceLabel}</strong>
                <small>{c.why} : {blocker.reasonCodes.map((code) => getEligibilityReason(locale, code)).join(" · ")}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
      <h3>{c.how}</h3>
      <p>{c.howLead}</p>
      <div className="provider-home-actions">
        <Link href={`/${locale}/sous-traitant/qualification${query}#qualification`} className="client-cta">{c.openQualification}</Link>
        <Link href={`/${locale}/contact`} className="client-ghost-link">{c.askReview}</Link>
      </div>
    </section>
  );
}

/** Contextual advice: each item explains why it matters and offers one link; nothing runs automatically. */
export function ProviderHomeAdvice({ locale, advice }: { locale: Locale; advice: ReadonlyArray<Omit<ProviderAdvice, "kind"> & { kind: string }> }) {
  if (advice.length === 0) return null;
  const ar = locale === "ar";
  return (
    <HomeCard id="provider-home-advice" className="client-ov-advice" title={ar ? "نصائح ماتريسيا" : "Conseils de Matricia"} lead={ar ? "اقتراحات مبنية على ملفكم. أنتم من يقرر." : "Suggestions calculées à partir de votre dossier. C’est vous qui décidez."}>
      <HomeRows rows={advice.map((item) => ({ id: item.kind, tone: item.tone === "peach" ? "peach" : "violet", Icon: Lightbulb, title: item.title, detail: item.why, badge: item.actionLabel, href: item.href }))} />
    </HomeCard>
  );
}
