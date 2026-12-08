import Link from "next/link";
import { Ban, CalendarDays, FileText, Lightbulb, Lock, ReceiptText } from "lucide-react";
import type { ProviderAdvice } from "@/modules/provider/data/home/advice";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ProviderHomeCounts, ProviderBlocker } from "@/modules/provider/data/home/view-model";
import type { MatriciaBalance } from "@/modules/provider/data/billing/matricia-balance";
import { formatMinor } from "@/modules/provider/data/billing/model";
import { getEligibilityReason } from "@/modules/provider/screens/qualification/messages";
import { providerSearchQuery } from "@/modules/provider/data/spaces/list-rows";

const copy = {
  fr: {
    kpis: "Mon travail",
    kpi: {
      consultationsDue: "Demandes à répondre",
      quotesInProgress: "Devis en attente",
      activeMissions: "Missions en cours",
      deliverablesDue: "Livrables à remettre",
    },
    money: "Mon argent",
    toReceive: "Mes clients me doivent",
    toReceiveNone: "Rien à encaisser pour le moment.",
    toPay: "À payer à Matricia",
    openMoney: "Voir mon argent",
    unknown: "—",
    week: "Ma semaine",
    weekLead: "Ce qui arrive à échéance dans vos consultations et vos missions.",
    weekConsultations: (n: number) => (n === 0 ? "Aucune réponse attendue" : `${n} consultation${n > 1 ? "s" : ""} à répondre`),
    weekDeliverables: (n: number) => (n === 0 ? "Aucun livrable attendu" : `${n} livrable${n > 1 ? "s" : ""} à remettre`),
    openPlanning: "Ouvrir mon planning",
    matricia: "À payer à Matricia",
    matriciaNothing: "Aucun montant dû à Matricia.",
    matriciaNext: (date: string) => `Prochaine échéance : ${date}`,
    matriciaOverdue: "Un montant est en retard de paiement.",
    matriciaOpen: "Voir le détail",
    matriciaUnavailable: "Montant indisponible pour le moment.",
    unlocks: "Ce que la qualification vous ouvre",
    unlockItems: [
      "Recevoir les consultations compatibles avec vos services et vos zones.",
      "Envoyer des devis et signer des contrats avec les clients.",
      "Être payé et construire votre réputation sur des missions vérifiées.",
    ],
    restricted: "Activité restreinte",
    restrictedLead: "Vos missions en cours continuent. Les actions ci-dessous sont suspendues jusqu’au réexamen de votre dossier.",
    blocked: "Ce qui est bloqué",
    blockedOrganization: "Toute votre activité",
    why: "Pourquoi",
    how: "Comment demander un réexamen",
    howLead: "Régularisez les points indiqués, puis écrivez à Matricia depuis vos messages pour demander le réexamen.",
    openQualification: "Régulariser mon dossier",
    askReview: "Écrire à Matricia",
    noBlocker: "Matricia vous indiquera dans vos messages les points à régulariser.",
  },
  ar: {
    kpis: "عملي",
    kpi: {
      consultationsDue: "طلبات للرد",
      quotesInProgress: "عروض في الانتظار",
      activeMissions: "مهام جارية",
      deliverablesDue: "مخرجات للتسليم",
    },
    money: "مالي",
    toReceive: "ما يدين لي به العملاء",
    toReceiveNone: "لا شيء للتحصيل حاليا.",
    toPay: "للأداء لماتريسيا",
    openMoney: "عرض مالي",
    unknown: "—",
    week: "أسبوعي",
    weekLead: "ما يحل أجله في استشاراتكم ومهامكم.",
    weekConsultations: (n: number) => (n === 0 ? "لا رد منتظر" : `${n} استشارة للرد`),
    weekDeliverables: (n: number) => (n === 0 ? "لا مخرجات منتظرة" : `${n} مخرجات للتسليم`),
    openPlanning: "فتح جدولي",
    matricia: "للأداء لماتريسيا",
    matriciaNothing: "لا يوجد مبلغ مستحق لماتريسيا.",
    matriciaNext: (date: string) => `الأجل القادم: ${date}`,
    matriciaOverdue: "يوجد مبلغ متأخر الأداء.",
    matriciaOpen: "عرض التفاصيل",
    matriciaUnavailable: "المبلغ غير متاح حاليا.",
    unlocks: "ما يتيحه لكم التأهيل",
    unlockItems: [
      "تلقي الاستشارات المتوافقة مع خدماتكم ومناطقكم.",
      "إرسال العروض وتوقيع العقود مع العملاء.",
      "تحصيل مستحقاتكم وبناء سمعتكم عبر مهام موثقة.",
    ],
    restricted: "نشاط مقيد",
    restrictedLead: "تستمر مهامكم الجارية. الإجراءات أدناه موقوفة إلى حين إعادة فحص ملفكم.",
    blocked: "ما هو موقوف",
    blockedOrganization: "كامل نشاطكم",
    why: "السبب",
    how: "كيف تطلبون إعادة الفحص",
    howLead: "سووا النقاط المشار إليها، ثم راسلوا ماتريسيا من رسائلكم لطلب إعادة الفحص.",
    openQualification: "تسوية ملفي",
    askReview: "مراسلة ماتريسيا",
    noBlocker: "ستبين لكم ماتريسيا في رسائلكم النقاط الواجب تسويتها.",
  },
} as const;

type KpiKey = "consultationsDue" | "quotesInProgress" | "activeMissions" | "deliverablesDue";

function formatDate(value: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
}

/** Four clickable indicators; an unreadable counter shows a dash, never a made-up zero. */
export function ProviderHomeKpis({ locale, query, counts }: { locale: Locale; query: string; counts: ProviderHomeCounts }) {
  const c = copy[locale];
  const base = `/${locale}/sous-traitant`;
  const items: Array<{ key: KpiKey; href: string }> = [
    { key: "consultationsDue", href: `${base}/consultations${providerSearchQuery(query, { tab: "answer" })}` },
    { key: "quotesInProgress", href: `${base}/devis${query}` },
    { key: "activeMissions", href: `${base}/missions${query}` },
  ];
  return (
    <section className="provider-home-kpis" aria-label={c.kpis}>
      <h2 className="sr-only">{c.kpis}</h2>
      {items.map((item) => {
        const value = counts[item.key];
        return (
          <Link key={item.key} href={item.href} className="client-card provider-home-kpi">
            <strong>{value === null ? c.unknown : value}</strong>
            <span>{c.kpi[item.key]}</span>
          </Link>
        );
      })}
    </section>
  );
}

export function ProviderHomeWeek({ locale, query, counts }: { locale: Locale; query: string; counts: ProviderHomeCounts }) {
  const c = copy[locale];
  return (
    <article className="client-card provider-home-week" aria-labelledby="provider-home-week">
      <header>
        <h2 id="provider-home-week"><CalendarDays className="size-4" aria-hidden />{c.week}</h2>
        <p>{c.weekLead}</p>
      </header>
      <ul className="client-feed">
        <li><span><strong>{counts.consultationsDue === null ? c.unknown : c.weekConsultations(counts.consultationsDue)}</strong></span></li>
        <li><span><strong>{counts.deliverablesDue === null ? c.unknown : c.weekDeliverables(counts.deliverablesDue)}</strong></span></li>
      </ul>
      <Link href={`/${locale}/sous-traitant/planning${query}`} className="client-ghost-link">{c.openPlanning}</Link>
    </article>
  );
}

export function ProviderHomeMatricia({ locale, query, balance, receivables }: { locale: Locale; query: string; balance: MatriciaBalance | null | undefined; receivables?: { totals: Array<{ currency: string; amountMinor: string }> } | null }) {
  const c = copy[locale];
  // What clients still owe (contract price minus declared receipts), never the unpaid Matricia invoices.
  const toCollect = receivables ? receivables.totals.map((item) => formatMinor(item.amountMinor, item.currency, locale)).join(" · ") : null;
  return (
    <article className="client-card provider-home-matricia" aria-labelledby="provider-home-matricia">
      <header>
        <h2 id="provider-home-matricia"><ReceiptText className="size-4" aria-hidden />{c.money}</h2>
      </header>
      <h3>{c.toReceive}</h3>
      <p>{receivables === null || receivables === undefined ? c.unknown : !toCollect ? c.toReceiveNone : <strong className="provider-home-amount">{toCollect}</strong>}</p>
      <h3>{c.toPay}</h3>
      {balance === null || balance === undefined ? (
        <p role="status">{c.matriciaUnavailable}</p>
      ) : balance.due.length === 0 ? (
        <p>{c.matriciaNothing}</p>
      ) : (
        <>
          <p className="provider-home-amount">
            {balance.due.map((item) => formatMinor(item.amountMinor, item.currency, locale)).join(" · ")}
          </p>
          {balance.nextDueOn ? <p>{c.matriciaNext(formatDate(balance.nextDueOn, locale))}</p> : null}
          {balance.overdue ? <p role="alert" className="provider-home-overdue">{c.matriciaOverdue}</p> : null}
        </>
      )}
      <Link href={`/${locale}/sous-traitant/facturation${query}`} className="client-ghost-link">{c.openMoney}</Link>
    </article>
  );
}

export function ProviderHomeUnlocks({ locale }: { locale: Locale }) {
  const c = copy[locale];
  return (
    <article className="client-card provider-home-unlocks" aria-labelledby="provider-home-unlocks">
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
        <Link href={`/${locale}/sous-traitant/messages${query}`} className="client-ghost-link">{c.askReview}</Link>
      </div>
    </section>
  );
}

/** Contextual advice: each item explains why it matters and offers one link; nothing runs automatically. */
export function ProviderHomeAdvice({ locale, advice }: { locale: Locale; advice: ReadonlyArray<Omit<ProviderAdvice, "kind"> & { kind: string }> }) {
  if (advice.length === 0) return null;
  const ar = locale === "ar";
  return (
    <section className="client-card provider-home-advice" aria-labelledby="provider-home-advice">
      <header>
        <h2 id="provider-home-advice"><Lightbulb className="size-4" aria-hidden />{ar ? "نصائح ماتريسيا" : "Conseils de Matricia"}</h2>
        <p>{ar ? "اقتراحات مبنية على ملفكم. أنتم من يقرر." : "Suggestions calculées à partir de votre dossier. C’est vous qui décidez."}</p>
      </header>
      <ul className="client-feed">
        {advice.map((item) => (
          <li key={item.kind} data-advice={item.kind}>
            <span className="client-feed-icon" data-tone={item.tone}><Lightbulb className="size-4" aria-hidden /></span>
            <span>
              <strong>{item.title}</strong>
              <small>{item.why}</small>
            </span>
            <Link href={item.href} className="client-text-link">{item.actionLabel} →</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
