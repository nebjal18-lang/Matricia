import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "next/link";
import { isLaunchFeatureOpen } from "@/modules/shared/lib/launch-features";
import { ArrowRight, CalendarDays, HeartPulse, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import type { ClientFeedRow } from "@/modules/client/data/home/view-model";
import type { HomeHealth, HomeSubscription } from "@/modules/client/data/home/extras-model";
import { messages as diagnosticMessages } from "@/modules/client/screens/diagnostics/messages";
import { formatDimensionKey } from "@/modules/client/screens/diagnostics/journey";
import { formatExactScore } from "@/modules/shared/lib/diagnostics-opportunities/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const copy = {
  fr: {
    noDate: "sans échéance",
    health: "Santé de l’entreprise",
    healthScore: "Score global",
    healthPriorities: "Vos priorités",
    healthRecommendations: "Recommandations",
    healthOpen: "Voir mon bilan",
    healthNone: "Faites le point en 10 minutes : le prédiagnostic révèle vos priorités et les solutions adaptées.",
    healthStart: "Faire mon prédiagnostic",
    calendar: "Calendrier",
    renewal: "Renouvellement de l’abonnement",
    plan: "Abonnement",
    trial: (days: number) => `Essai : ${days} jour(s) restant(s)`,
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
    healthScore: "النتيجة العامة",
    healthPriorities: "أولوياتكم",
    healthRecommendations: "التوصيات",
    healthOpen: "عرض تقييمي",
    healthNone: "قيّموا وضعكم في 10 دقائق: يكشف التقييم الأولي أولوياتكم والحلول الملائمة.",
    healthStart: "إجراء التقييم الأولي",
    calendar: "الرزنامة",
    renewal: "تجديد الاشتراك",
    plan: "الاشتراك",
    trial: (days: number) => `الفترة التجريبية: ${days} يوم متبقٍ`,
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

function Section({ id, title, icon, action, children }: { id: string; title: string; icon: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="client-card client-home-section" aria-labelledby={`${id}-title`}>
      <header className="client-home-section-head">
        <h2 id={`${id}-title`}>{icon}{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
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

export function ClientHomeHealth({ locale, query, health }: { locale: Locale; query: string; health: HomeHealth }) {
  const t = copy[locale];
  if (health.status === "unavailable") return null;
  if (health.status === "none") {
    return (
      <Section id="sante" title={t.health} icon={<HeartPulse aria-hidden className="size-4" />}>
        <p>{t.healthNone}</p>
        <Link href={`/${locale}/client/diagnostics${query}`} className="client-secondary-action">{t.healthStart}</Link>
      </Section>
    );
  }
  const ratings = diagnosticMessages(locale).ratings;
  return (
    <Section
      id="sante"
      title={t.health}
      icon={<HeartPulse aria-hidden className="size-4" />}
      action={<Link href={`/${locale}/client/diagnostics/${health.runId}${query}`} className="client-text-link">{t.healthOpen}<ArrowRight aria-hidden className="size-4 rtl:rotate-180" /></Link>}
    >
      <p className="client-home-health-score">
        <span>{t.healthScore}</span>
        <strong dir="ltr">{formatExactScore(health.score)}/100</strong>
        <span className="client-status-pill" data-rating={health.rating}>{ratings[health.rating]}</span>
      </p>
      {health.priorities.length ? (
        <>
          <h3>{t.healthPriorities}</h3>
          <ul className="client-home-list">
            {health.priorities.map((item) => <li key={item.key}><span>{formatDimensionKey(item.key)}</span><strong dir="ltr">{formatExactScore(item.score)}/100</strong></li>)}
          </ul>
        </>
      ) : null}
      {health.recommendations.length ? (
        <>
          <h3>{t.healthRecommendations}</h3>
          <ul className="client-home-list">
            {health.recommendations.map((item) => <li key={item.id}><span>{item.title}</span></li>)}
          </ul>
        </>
      ) : null}
    </Section>
  );
}

export function ClientHomeCalendar({ locale, rows, subscription }: { locale: Locale; rows: readonly ClientFeedRow[]; subscription: HomeSubscription }) {
  const t = copy[locale];
  const entries = [...rows];
  if (subscription.status === "ready" && subscription.periodEnd) {
    entries.push({ id: "subscription-renewal", title: t.renewal, href: `/${locale}/client/abonnement`, dueAt: subscription.periodEnd });
  }
  const sorted = entries.sort((left, right) => Date.parse(left.dueAt ?? "9999-12-31") - Date.parse(right.dueAt ?? "9999-12-31")).slice(0, 5);
  if (!sorted.length) return null;
  return (
    <Section id="calendrier" title={t.calendar} icon={<CalendarDays aria-hidden className="size-4" />}>
      <ol className="client-home-list">
        {sorted.map((row) => (
          <li key={row.id}>
            <Link href={row.href}>{row.title}</Link>
            <small>{dateLabel(row.dueAt, locale, t.noDate)}</small>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function ClientHomePlanLine({ locale, query, subscription }: { locale: Locale; query: string; subscription: HomeSubscription }) {
  const t = copy[locale];
  if (subscription.status === "unavailable") return null;
  return (
    <section className="client-card client-home-plan" aria-label={t.plan}>
      <Wallet aria-hidden className="size-4" />
      {subscription.status === "none" ? (
        <>
          <span>{t.noPlan}</span>
          {subscription.canStartTrial ? <Link href={`/${locale}/client/abonnement${query}`} className="client-secondary-action">{t.startTrial}</Link> : null}
        </>
      ) : (
        <>
          <span><strong>{t.plan} {subscription.planCode ?? ""}</strong>{subscription.trialDaysLeft !== null ? ` · ${t.trial(subscription.trialDaysLeft)}` : subscription.periodEnd ? ` · ${t.renewOn} ${dateLabel(subscription.periodEnd, locale, "")}` : ""}</span>
          <Link href={`/${locale}/client/abonnement${query}`} className="client-text-link">{t.manage}</Link>
        </>
      )}
      {isLaunchFeatureOpen("CREDITS") ? <Link href={`/${locale}/client/credits${query}`} className="client-text-link">{t.credits}</Link> : null}
    </section>
  );
}
