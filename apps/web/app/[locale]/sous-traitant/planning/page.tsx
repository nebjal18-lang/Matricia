import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import Link from "@/modules/shared/ui/intent-link";
import { z } from "zod";
import { loadProviderPlanning } from "@/modules/provider/data/planning/repository";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { addCalendarDays,mondayOnOrBefore,weekDays,ymdInZone } from "@/modules/provider/data/planning/events";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { PlanningWeekBoard } from "@/modules/provider/screens/planning/planning-board";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";

function requestedMonday(week: string | undefined, today: string): string {
  if (week && z.string().date().safeParse(week).success) return mondayOnOrBefore(week);
  return mondayOnOrBefore(today);
}

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Planning", ar: "التخطيط" });
}

export default async function ProviderPlanningPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; week?: string; page?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/planning` }));
  const copy =
    locale === "ar"
      ? {
          title: "التخطيط",
          eyebrow: "المواعيد الحقيقية",
          lead: "ما عليكم تسليمه أو استلامه هذا الأسبوع.",
          unavailable: "تعذر تحميل المواعيد. أعد المحاولة.",
        }
      : {
          title: "Planning",
          eyebrow: "Échéances réelles",
          lead: "Ce que vous avez à rendre ou à recevoir cette semaine.",
          unavailable: "Impossible de charger les échéances. Réessayez.",
        };
  const contextState = providerContextReadState(space, query.organizationId);
  if (contextState) {
    return (
      <ProviderAppShell
        locale={locale}
        organizations={space.organizations}
        selectedQuery={space.selectedQuery}
        selectedOrganizationId={space.selectedOrganizationId}
        userEmail={space.userEmail}
        active="planning"
        title={copy.title}
        lead={copy.lead}
      >
        <ProviderReadState
          locale={locale}
          organizations={space.organizations}
          state={contextState}
          retryHref={`/${locale}/sous-traitant/planning${space.selectedQuery}`}
          reason={space.readError ?? undefined}
        />
      </ProviderAppShell>
    );
  }
  const today = ymdInZone(new Date().toISOString());
  const monday = requestedMonday(query.week, today);
  const days = weekDays(monday);
  const rawPage = Number(query.page ?? "1"),
    page = Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= 100000 ? rawPage : 1;
  const planning = await loadProviderPlanning(locale, space.selectedOrganizationId, monday, page),
    events = planning.status === "success" ? planning.events : [];
  const org = space.selectedQuery;
  const weekQuery = (week: string, listPage = 1) => {
    const params = new URLSearchParams(org.startsWith("?") ? org.slice(1) : org);
    params.set("week", week);
    if (listPage > 1) params.set("page", String(listPage));
    const encoded = params.toString();
    return encoded ? `?${encoded}` : `?week=${week}`;
  };
  const partialFail = planning.status === "error";

  return (
    <ProviderAppShell
      locale={locale}
      organizations={space.organizations}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="planning"
      title={copy.title}
      lead={copy.lead}
      kicker={partialFail ? copy.unavailable : undefined}
    >
      {partialFail ? (
        <p role="alert" className="client-access-note">
          {copy.unavailable}
        </p>
      ) : null}
      {planning.status === "success" && !planning.billingVisible ? (
        <p className="client-access-note">
          {locale === "ar" ? "المواعيد المالية متاحة لأدوار المالك والمحاسبة فقط." : "Les échéances de paiement sont réservées au propriétaire et au comptable."}
        </p>
      ) : null}
      {planning.status === "success" && planning.operationalScopeIncomplete ? (
        <p role="status" className="client-card">
          {locale === "ar"
            ? "التخطيط جزئي: توجد مهام مقروءة ينتظر نطاقها التشغيلي التوفيق مع الملحق الموقّع. تظل المواعيد المعروفة معروضة، ولا يمكن تأكيد خلو الأسبوع من المواعيد."
            : "Certaines missions attendent la mise à jour de leur avenant signé : d’autres échéances peuvent exister. "}{" "}
          <Link href={`/${locale}/sous-traitant/missions${org}`}>{locale === "ar" ? "مراجعة المهام" : "Voir les missions"}</Link>
        </p>
      ) : null}
      {planning.status === "success" ? (
        <PlanningWeekBoard
          locale={locale}
          events={events}
          incomplete={planning.operationalScopeIncomplete}
          days={days}
          today={today}
          prevHref={`/${locale}/sous-traitant/planning${weekQuery(addCalendarDays(monday, -7))}`}
          nextHref={`/${locale}/sous-traitant/planning${weekQuery(addCalendarDays(monday, 7))}`}
          todayHref={`/${locale}/sous-traitant/planning${weekQuery(mondayOnOrBefore(today))}`}
        />
      ) : (
        <Link href={`/${locale}/sous-traitant/planning${weekQuery(monday, page)}`} className="client-ghost-link">
          {locale === "ar" ? "إعادة المحاولة" : "Réessayer"}
        </Link>
      )}
      {planning.status === "success" && (planning.hasMore || planning.page > 1) ? (
        <nav aria-label={locale === "ar" ? "صفحات مواعيد الأسبوع" : "Pages des échéances de la semaine"} className="workspace-pager">
          <span>
            {locale === "ar" ? "الصفحة" : "Page"} {planning.page}
          </span>
          {planning.page > 1 ? (
            <Link href={`/${locale}/sous-traitant/planning${weekQuery(monday, planning.page - 1)}`}>{locale === "ar" ? "الصفحة السابقة" : "Précédent"}</Link>
          ) : null}
          {planning.hasMore ? (
            <Link href={`/${locale}/sous-traitant/planning${weekQuery(monday, planning.page + 1)}`}>{locale === "ar" ? "المواعيد التالية" : "Suivant"}</Link>
          ) : null}
        </nav>
      ) : null}
    </ProviderAppShell>
  );
}
