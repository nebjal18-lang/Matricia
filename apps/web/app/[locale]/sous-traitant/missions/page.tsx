import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { ProviderHowItWorks } from "@/modules/provider/screens/home/how-it-works";
import { ProviderSectionAdvice } from "@/modules/provider/screens/home/section-advice";
import { ProviderListPagination } from "@/modules/provider/ui/list-pagination";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import { loadProviderMissions } from "@/modules/provider/data/missions/repository";
import { filterListRows,missionRowsFromDashboard,providerSearchQuery } from "@/modules/provider/data/spaces/list-rows";
import { ProviderMissionsBoard } from "@/modules/provider/screens/spaces/boards";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Missions et livrables", ar: "المهام والتسليمات" });
}

export default async function ProviderMissionsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; q?: string; page?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/missions` }));
  const c = providerCopy(locale);
  const contextState = providerContextReadState(space, query.organizationId);
  const organizationId = space.selectedOrganizationId ?? query.organizationId;
  const result = contextState ? null : await loadProviderMissions(locale, organizationId, undefined, /^\d{1,6}$/.test(query.page ?? "") ? Number(query.page) : 1, query.q ?? "");
  if (result?.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/missions` }));
  const boardQuery = providerSearchQuery(space.selectedQuery, { q: query.q });
  // Totals only when the whole list is on the page: a partial sum would be a wrong figure.
  const missionRows = result?.status === "success" ? missionRowsFromDashboard(result.dashboard, locale, space.selectedQuery) : [];
  const totals =
    result?.status === "success" && !query.q && (result.dashboard.listPage ?? 1) === 1 && !result.dashboard.hasMoreMissions
      ? {
          active: result.dashboard.missions.filter((mission) => !["COMPLETED", "CANCELLED"].includes(mission.status)).length,
          deliverables: missionRows.reduce((sum, row) => sum + (row.pendingDeliverables ?? 0), 0),
          done: result.dashboard.missions.filter((mission) => mission.status === "COMPLETED").length,
        }
      : null;
  const failureReason = contextState ?? (result?.status === "error" ? result.reason : null);
  const failureState =
    failureReason === "CONTEXT_REQUIRED" || failureReason === "choose-organization"
      ? ("choose-organization" as const)
      : failureReason === "NO_PROVIDER_ORGANIZATION" || failureReason === "no-organization"
        ? ("no-organization" as const)
        : failureReason === "FORBIDDEN" || failureReason === "forbidden"
          ? ("forbidden" as const)
          : failureReason
            ? ("unavailable" as const)
            : null;
  return (
    <ProviderAppShell
      locale={locale}
      organizations={space.organizations}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="missions"
      title={c.misTitle}
      lead={c.misLead}
      languagePath={`/${locale}/sous-traitant/missions?${new URLSearchParams({ ...Object.fromEntries(Object.entries(query).filter((entry): entry is [string, string] => typeof entry[1] === "string")) })}`}
    >
      <ProviderSectionAdvice section="missions" locale={locale} organizationId={space.selectedOrganizationId ?? null} query={space.selectedQuery} />
      {failureState ? (
        <main className="client-page">
          <ProviderReadState
            locale={locale}
            state={failureState}
            retryHref={`/${locale}/sous-traitant/missions${space.selectedQuery}`}
            reason={typeof failureReason === "string" ? failureReason : undefined}
          />
        </main>
      ) : null}
      {result?.status === "success" ? (
        <ProviderListPagination
          locale={locale}
          path={`/${locale}/sous-traitant/missions`}
          query={boardQuery}
          page={result.dashboard.listPage ?? 1}
          hasMore={Boolean(result.dashboard.hasMoreMissions)}
        />
      ) : null}
      {result?.status === "success" ? (
        <ProviderMissionsBoard locale={locale} query={boardQuery} totals={totals} rows={filterListRows(missionRows, query.q ?? "")} />
      ) : null}
      <ProviderHowItWorks topic="mission" locale={locale} />
      <ProviderHowItWorks topic="amendment" locale={locale} />
    </ProviderAppShell>
  );
}
