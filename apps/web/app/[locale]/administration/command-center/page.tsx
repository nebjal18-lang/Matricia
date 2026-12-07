import Link from "next/link";
import { AdminSearchResults } from "@/modules/admin/screens/command-center/search";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert, AlertDescription, AlertTitle } from "@/modules/shared/ui/alert";
import { loadAdminCommandCenter } from "@/modules/admin/data/command-center/repository";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { adminCopy } from "@/modules/admin/data/spaces/copy";
import { buildHubMetrics } from "@/modules/admin/data/spaces/hub-metrics";
import { loadAdminSupervisionDashboard } from "@/modules/admin/data/supervision/repository";
import { CommandCenterPanel } from "@/modules/admin/screens/command-center/command-center-panel";
import { getCommandCenterMessages } from "@/modules/admin/screens/command-center/messages";
import { AdminDirectoryBoard } from "@/modules/admin/screens/spaces/boards";
import { AdminAppShell } from "@/modules/admin/ui/admin-app-shell";
import { loadAdminWorkMetrics } from "@/modules/admin/data/command-center/work-metrics-repository";
import { WorkMetricsPanel } from "@/modules/admin/screens/command-center/work-metrics-panel";
import { loadAdminNetworkReadinessCounts } from "@/modules/admin/data/command-center/network-readiness-repository";
import { adminGlobalState, buildLaunchReadiness, buildNetworkReadiness, withNetworkReadiness } from "@/modules/admin/data/command-center/home-state";
import { summarizeAdminWork } from "@/modules/admin/data/command-center/view-model";
import { availableRoleViews, filterByRoleView, resolveRoleView, roleViewLabel } from "@/modules/admin/data/command-center/role-views";
import { filterWorkItemsByKind, parseWorkKindFilter, workKindFilterLabel } from "@/modules/admin/data/command-center/work-kind-filter";
import { loadDeliveryPreparationWorkspace } from "@/modules/admin/screens/delivery-preparation/load";
import { AdminLaunchReadiness, AdminStateBand } from "@/modules/admin/screens/command-center/home-state-panels";
import { hasPlatformRole, loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import { PLATFORM_ADMIN_ROLES } from "@/modules/shared/lib/connected-space/workspace-landing";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return { title: "Matricia" };
  const m = getCommandCenterMessages(locale);
  return { title: m.title };
}

export default async function AdminCommandCenterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; q?: string; actionPage?: string; actionStatus?: string; type?: string; vue?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveAdminSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/administration/command-center` }));
  const m = getCommandCenterMessages(locale);
  const c = adminCopy(locale);
  const fr = locale === "fr";
  const [result, supervision] = await Promise.all([
    loadAdminCommandCenter(Number(query.actionPage ?? "1"), query.actionStatus),
    loadAdminSupervisionDashboard(50),
  ]);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") {
    redirect(connexionHref(locale, { next: `/${locale}/administration/command-center` }));
  }
  const currentParams = new URLSearchParams(space.selectedQuery);
  if (query.q?.trim()) currentParams.set("q", query.q.trim());
  if (query.actionPage) currentParams.set("actionPage", query.actionPage);
  if (query.actionStatus) currentParams.set("actionStatus", query.actionStatus);
  const platformAccess = await loadMyPlatformAccess();
  const roles = platformAccess.status === "ok" ? platformAccess.roles : new Set<string>();
  const roleView = resolveRoleView(query.vue, roles);
  const roleViews = availableRoleViews(roles);
  if (query.vue && roleView === query.vue) currentParams.set("vue", roleView);
  const kindFilter = parseWorkKindFilter(query.type);
  if (kindFilter) currentParams.set("type", kindFilter);
  const currentQuery = currentParams.size ? `?${currentParams.toString()}` : "";
  const alternate = locale === "fr" ? "ar" : "fr";
  const keyCount = result.status === "success" ? result.dashboard.workItems.length * 2 + result.dashboard.actions.length + 1 : 1;
  const enrichment = supervision.status === "success" ? supervision.value.work_enrichment : {};
  const nowIso = new Date().toISOString();
  const workMetrics = result.status === "success" ? await loadAdminWorkMetrics(nowIso) : null;
  const visibleItems = result.status === "success" ? filterByRoleView(result.dashboard.workItems, roleView) : [];
  const globalState = result.status === "success" ? adminGlobalState(summarizeAdminWork(visibleItems, nowIso)) : null;
  const viewHref = (view: string) => {
    const params = new URLSearchParams(space.selectedQuery.startsWith("?") ? space.selectedQuery.slice(1) : space.selectedQuery);
    if (kindFilter) params.set("type", kindFilter);
    params.set("vue", view);
    return `/${locale}/administration/command-center?${params.toString()}`;
  };
  const preparation = platformAccess.status === "ok" && platformAccess.requirementSatisfied && hasPlatformRole(platformAccess.roles, PLATFORM_ADMIN_ROLES)
    ? await loadDeliveryPreparationWorkspace(platformAccess.client, {})
    : null;
  const baseReadiness = preparation?.status === "success" ? buildLaunchReadiness(preparation.workspace.overview, locale, space.selectedQuery) : null;
  const networkCounts = baseReadiness ? await loadAdminNetworkReadinessCounts() : null;
  const readiness = baseReadiness && networkCounts
    ? withNetworkReadiness(baseReadiness, buildNetworkReadiness(networkCounts, locale, space.selectedQuery))
    : baseReadiness;
  const metrics = buildHubMetrics("home", supervision.status === "success" ? supervision.value : null, locale);

  return (
    <AdminAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="home"
      alternateHref={`/${alternate}/administration/command-center${currentQuery}`}
      title={m.title}
      lead={fr ? "Retrouvez ici tous les dossiers qui attendent une décision de Matricia, classés par priorité." : "تجدون هنا جميع الملفات التي تنتظر قرار ماتريسيا، مرتبة حسب الأولوية."}
      kicker={c.kicker}
    >
      {query.q?.trim() ? (
        <AdminSearchResults
          locale={locale}
          query={query.q.trim()}
          organizationQuery={space.selectedQuery}
          dashboard={result.status === "success" ? result.dashboard : null}
        />
      ) : null}

      <div className="client-page admin-command-home">
        {globalState ? <AdminStateBand state={globalState} locale={locale} /> : null}
        {roleViews.length > 1 ? (
          <nav className="client-tabs admin-role-views mb-4" aria-label={fr ? "Vue par métier" : "العرض حسب المهنة"}>
            {roleViews.map((view) => (
              <Link key={view} href={viewHref(view)} data-active={view === roleView ? "true" : undefined} aria-current={view === roleView ? "page" : undefined}>
                {roleViewLabel(view, locale)}
              </Link>
            ))}
          </nav>
        ) : null}
        {readiness && !kindFilter ? <AdminLaunchReadiness readiness={readiness} locale={locale} /> : null}
        {workMetrics && !kindFilter ? <WorkMetricsPanel metrics={workMetrics.status === "success" ? workMetrics.metrics : null} truncated={workMetrics.status === "success" && workMetrics.truncated} locale={locale} /> : null}
        {kindFilter ? (
          <p className="client-card admin-kind-filter mb-4 p-4">
            {workKindFilterLabel(kindFilter, locale)}{" "}
            <Link href={`/${locale}/administration/command-center${space.selectedQuery}`}>{fr ? "Voir tous les dossiers" : "عرض كل الملفات"}</Link>
          </p>
        ) : null}
        {result.status === "error" ? (
          <section id="command-today" aria-label={fr ? "File du jour" : "طابور اليوم"}>
            <Alert variant="destructive">
              <AlertTitle>
                {result.reason === "FORBIDDEN" ? m.forbiddenPage : result.reason === "MFA_REQUIRED" ? m.mfaRequired : m.loadError}
              </AlertTitle>
              <AlertDescription>
                {fr
                  ? "La file n’a pas pu être chargée ; elle ne peut pas être considérée comme vide."
                  : "تعذر تحميل قائمة المعالجة. لا يمكن اعتبارها فارغة."}
              </AlertDescription>
            </Alert>
          </section>
        ) : (
          <CommandCenterPanel
            dashboard={{ ...result.dashboard, workItems: kindFilter ? filterWorkItemsByKind(visibleItems, kindFilter) : visibleItems }}
            query={currentQuery}
            locale={locale}
            m={m}
            enrichment={enrichment}
            currentTime={nowIso}
            keys={Array.from({ length: keyCount }, () => crypto.randomUUID())}
          />
        )}

        <details id="admin-directory" className="client-card admin-command-directory p-4">
          <summary className="min-h-11 cursor-pointer font-semibold">{fr ? "Répertoire plateforme" : "دليل المنصة"}</summary>
          <div className="mt-4">
            <AdminDirectoryBoard locale={locale} query={space.selectedQuery} metrics={metrics} embedded compact />
          </div>
        </details>
      </div>
    </AdminAppShell>
  );
}
