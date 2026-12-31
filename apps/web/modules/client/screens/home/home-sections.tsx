import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { isLaunchFeatureOpen } from "@/modules/shared/lib/launch-features";
import { Lightbulb, Wallet } from "lucide-react";
import type { ClientFeedRow } from "@/modules/client/data/home/view-model";
import type { HomeHealth, HomeSubscription } from "@/modules/client/data/home/extras-model";
import { messages as diagnosticMessages } from "@/modules/client/screens/diagnostics/messages";
import { formatDimensionKey } from "@/modules/client/screens/diagnostics/journey";
import { formatExactScore } from "@/modules/shared/lib/diagnostics-opportunities/model";
import { plural } from "@/modules/shared/lib/format/plural";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { HomeCard, HomeGo, HomeIcon, HomeScoreRing } from "@/modules/shared/ui/home/home-parts";

const copy = {
  fr: {
    noDate: "sans échéance",
    health: "Santé de l’entreprise",
    healthLead: "D’après votre dernier diagnostic terminé.",
    healthUnit: "sur 100",
    healthPriorities: "Vos priorités",
    healthRecommendations: "Recommandations",
    healthOpen: "Voir mon bilan",
    healthNone: "Faites le point en 10 minutes : le prédiagnostic révèle vos priorités et les solutions adaptées.",
    healthStart: "Faire mon prédiagnostic",
    calendar: "Calendrier",
    calendarLead: "Vos prochaines échéances.",
    calendarOpen: "Voir mes projets",
    renewal: "Renouvellement de l’abonnement",
    plan: "Abonnement",
    renewOn: "Renouvellement le",
    noPlan: "Aucun abonnement actif.",
    startTrial: "Démarrer l’essai gratuit",
    manage: "Gérer l’abonnement",
    credits: "Voir mes crédits & Box",
    welcomeTitle: "Bienvenue sur Matricia",
    welcomeLead: "Trois étapes pour démarrer :",
    welcome: [
      { title: "Faire le prédiagnostic", text: "Identifiez vos priorités en quelques minutes.", href: "/client/diagnostics" },
      { title: "Décrire un besoin", text: "Recevez des offres de prestataires vérifiés.", href: "/besoin" },
      { title: "Inviter votre équipe", text: "Partagez les validations avec vos collaborateurs.", href: "/organisation" },
    ],
  },
  ar: {
    noDate: "بدون أجل",
    health: "صحة المؤسسة",
    healthLead: "حسب آخر تشخيص مكتمل.",
    healthUnit: "من 100",
    healthPriorities: "أولوياتكم",
    healthRecommendations: "التوصيات",
    healthOpen: "عرض تقييمي",
    healthNone: "قيّموا وضعكم في 10 دقائق: يكشف التقييم الأولي أولوياتكم والحلول الملائمة.",
    healthStart: "إجراء التقييم الأولي",
    calendar: "الرزنامة",
    calendarLead: "آجالكم القادمة.",
    calendarOpen: "عرض مشاريعي",
    renewal: "تجديد الاشتراك",
    plan: "الاشتراك",
    renewOn: "التجديد في",
    noPlan: "لا يوجد اشتراك نشط.",
    startTrial: "بدء التجربة المجانية",
    manage: "إدارة الاشتراك",
    credits: "عرض أرصدتي والصندوق",
    welcomeTitle: "مرحباً بكم في ماتريسيا",
    welcomeLead: "ثلاث خطوات للبدء:",
    welcome: [
      { title: "إجراء التقييم الأولي", text: "حددوا أولوياتكم في بضع دقائق.", href: "/client/diagnostics" },
      { title: "وصف احتياج", text: "تلقوا عروض موردين موثوقين.", href: "/besoin" },
      { title: "دعوة فريقكم", text: "شاركوا المصادقات مع زملائكم.", href: "/organisation" },
    ],
  },
} as const;

function dateLabel(value: string | null, locale: Locale, fallback: string) {
  if (!value) return fallback;
  return casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(value));
}

function trialLabel(days: number, locale: Locale) {
  return plural(days, locale, { one: "Essai : {n} jour restant", other: "Essai : {n} jours restants" }, { zero: "الفترة التجريبية: آخر يوم", one: "الفترة التجريبية: يوم واحد متبقٍ", two: "الفترة التجريبية: يومان متبقيان", few: "الفترة التجريبية: {n} أيام متبقية", other: "الفترة التجريبية: {n} يومًا متبقيًا" });
}

/** « 62.00 » reads « 62 » and « 62.50 » reads « 62,5 »: the exact value stays in the report. */
function scoreLabel(score: string, locale: Locale) {
  const exact = formatExactScore(score);
  const short = exact.includes(".") ? exact.replace(/\.?0+$/u, "") : exact;
  return locale === "fr" ? short.replace(".", ",") : short;
}

export function ClientHomeWelcome({ locale, query }: { locale: Locale; query: string }) {
  const t = copy[locale];
  return (
    <section className="client-card client-home-welcome" aria-labelledby="home-welcome-title">
      <h2 id="home-welcome-title">{t.welcomeTitle}</h2>
      <p>{t.welcomeLead}</p>
      <ol>
        {t.welcome.map((step, index) => (
          <li key={step.href}>
            <span aria-hidden>{index + 1}</span>
            <div>
              <strong>{step.title}</strong>
              <p>{step.text}</p>
            </div>
            <Link href={`/${locale}${step.href}${query}`} className={index === 0 ? "client-cta" : "client-secondary-action"}>{step.title}</Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

const RATING_TONE = { GOOD: "mint", ATTENTION: "peach", IMPORTANT: "coral", CRITICAL: "coral" } as const;

export function ClientHomeHealth({ locale, query, health }: { locale: Locale; query: string; health: HomeHealth }) {
  const t = copy[locale];
  if (health.status === "unavailable") return null;
  if (health.status === "none") {
    return (
      <HomeCard id="sante" className="client-ov-health" title={t.health}>
        <p>{t.healthNone}</p>
        <Link href={`/${locale}/client/diagnostics${query}`} className="client-secondary-action">{t.healthStart}</Link>
      </HomeCard>
    );
  }
  return (
    <HomeCard
      id="sante"
      className="client-ov-health"
      title={t.health}
      lead={t.healthLead}
      aside={<Link href={`/${locale}/client/diagnostics/${health.runId}${query}`} className="client-text-link">{t.healthOpen}<HomeGo /></Link>}
    >
      <div className="client-ov-split">
        <div>
          <HomeScoreRing percent={Number(health.score)} value={scoreLabel(health.score, locale)} unit={t.healthUnit} />
          <p className="client-ov-badge" data-tone={RATING_TONE[health.rating]}>{diagnosticMessages(locale).ratings[health.rating]}</p>
        </div>
        <div>
          {health.priorities.length ? (
            <>
              <h3>{t.healthPriorities}</h3>
              <dl className="client-ov-axes">
                {health.priorities.map((item) => <div key={item.key}><dt>{formatDimensionKey(item.key)}</dt><dd dir="ltr">{scoreLabel(item.score, locale)}/100</dd></div>)}
              </dl>
            </>
          ) : null}
          {health.recommendations.length ? (
            <>
              <h3>{t.healthRecommendations}</h3>
              <ul className="client-ov-rows">
                {health.recommendations.map((item) => <li key={item.id}><p><HomeIcon Icon={Lightbulb} tone="violet" /><span><strong>{item.title}</strong></span></p></li>)}
              </ul>
            </>
          ) : null}
        </div>
      </div>
    </HomeCard>
  );
}

export function ClientHomeCalendar({ locale, query, rows, subscription }: { locale: Locale; query: string; rows: readonly ClientFeedRow[]; subscription: HomeSubscription }) {
  const t = copy[locale];
  const entries = [...rows];
  if (subscription.status === "ready" && subscription.periodEnd) {
    entries.push({ id: "subscription-renewal", title: t.renewal, href: `/${locale}/client/abonnement`, dueAt: subscription.periodEnd });
  }
  const sorted = entries.sort((left, right) => Date.parse(left.dueAt ?? "9999-12-31") - Date.parse(right.dueAt ?? "9999-12-31")).slice(0, 4);
  if (!sorted.length) return null;
  const intl = locale === "ar" ? "ar-MA" : "fr-MA";
  const day = casablancaDateFormat(intl, { day: "numeric" }), month = casablancaDateFormat(intl, { month: "short" });
  return (
    <HomeCard id="calendrier" className="client-ov-calendar" title={t.calendar} lead={t.calendarLead} aside={<Link href={`/${locale}/client/missions${query}`} className="client-text-link">{t.calendarOpen}<HomeGo /></Link>}>
      <ol className="client-ov-rows">
        {sorted.map((row) => (
          <li key={row.id}>
            <Link href={row.href}>
              <span className="client-ov-date" aria-hidden>{row.dueAt ? <><strong>{day.format(new Date(row.dueAt))}</strong>{month.format(new Date(row.dueAt))}</> : "—"}</span>
              <span><strong>{row.title}</strong><small>{dateLabel(row.dueAt, locale, t.noDate)}</small></span>
              <HomeGo />
            </Link>
          </li>
        ))}
      </ol>
    </HomeCard>
  );
}

export function ClientHomePlanLine({ locale, query, subscription }: { locale: Locale; query: string; subscription: HomeSubscription }) {
  const t = copy[locale];
  if (subscription.status === "unavailable") return null;
  return (
    <section className="client-card client-ov-plan" aria-label={t.plan}>
      <HomeIcon Icon={Wallet} tone="peach" />
      {subscription.status === "none" ? (
        <>
          <span>{t.noPlan}</span>
          {subscription.canStartTrial ? <Link href={`/${locale}/client/abonnement${query}`} className="client-secondary-action">{t.startTrial}</Link> : null}
        </>
      ) : (
        <>
          <span><strong>{t.plan} {subscription.planCode ?? ""}</strong>{subscription.trialDaysLeft !== null ? ` · ${trialLabel(subscription.trialDaysLeft, locale)}` : subscription.periodEnd ? ` · ${t.renewOn} ${dateLabel(subscription.periodEnd, locale, "")}` : ""}</span>
          <Link href={`/${locale}/client/abonnement${query}`} className="client-text-link">{t.manage}</Link>
        </>
      )}
      {isLaunchFeatureOpen("CREDITS") ? <Link href={`/${locale}/client/credits${query}`} className="client-text-link">{t.credits}</Link> : null}
    </section>
  );
}
