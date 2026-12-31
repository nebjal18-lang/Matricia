import Link from "@/modules/shared/ui/intent-link";
import { MatriciaMark } from "@/modules/shared/ui/matricia-mark";
import { ArrowUpRight, Bell, Search } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertDescription } from "@/modules/shared/ui/alert";
import { Button } from "@/modules/shared/ui/button";
import { dashboardHomeCopy } from "@/modules/shared/module-hub-copy";
import type { DashboardActionSummary } from "@/modules/shared/lib/action-center/dashboard-summary";
import type { UserActionItem } from "@/modules/shared/lib/action-center/model";
import { organizationDisplayLabel } from "@/modules/shared/lib/directory-presentation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { clientDashboardCopy } from "@/modules/client/data/home/copy";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import type { ClientHomeSnapshot } from "@/modules/client/data/home/repository";
import {
  buildClientHomeTodoRows,
  countClientSituation,
  isResumeRequestStatus,
  toClientDeadlineRows,
} from "@/modules/client/data/home/view-model";
import { ClientWorkspaceNav } from "@/modules/client/ui/client-workspace-nav";
import { isEmptyHome, sortByUrgency } from "@/modules/client/data/home/extras-model";
import type { ClientHomeExtras } from "@/modules/client/data/home/extras";
import { ClientHomeCalendar, ClientHomeHealth, ClientHomePlanLine, ClientHomeWelcome } from "@/modules/client/screens/home/home-sections";
import { HomeCompareCard, HomeDecisionRing, HomeProgressCard, HomeProjectCard, HomeTiles, HomeTodoCard } from "@/modules/client/screens/home/home-overview";
import { homeOverviewCopy } from "@/modules/client/screens/home/home-overview-copy";
import { WorkspaceMobileNav } from "@/modules/shared/ui/workspace-mobile-nav";

export function ClientDashboardHome({
  locale,
  userEmail,
  organizationName,
  selectedOrganizationId,
  selectedQuery,
  alternate,
  search,
  searchedItems,
  summary,
  snapshot,
  membershipSwitcher,
  actionCenterError,
  showSignoutError,
  contextRejected,
  signOutAction,
  now,
  extras,
}: {
  locale: Locale;
  userEmail: string | null;
  organizationName: string | null;
  selectedOrganizationId: string | null;
  selectedQuery: string;
  alternate: "fr" | "ar";
  search: string;
  searchedItems: readonly UserActionItem[];
  summary: DashboardActionSummary;
  snapshot: ClientHomeSnapshot;
  membershipSwitcher: ReactNode;
  actionCenterError: boolean;
  showSignoutError: boolean;
  contextRejected: boolean;
  signOutAction: (formData: FormData) => Promise<void>;
  now: string;
  /** Company health and subscription line; absent while streaming. */
  extras?: ClientHomeExtras;
}): ReactNode {
  const m = dashboardHomeCopy[locale];
  const c = clientDashboardCopy[locale];
  const space = spaceCopy(locale);
  const project = snapshot.status === "success" ? snapshot.featuredProject : null;
  const counts = snapshot.status === "success" ? snapshot.counts : null;
  // The snapshot is read before the inbox: message and document counts come from the inbox itself.
  const insights = searchedItems.length
    ? { ...snapshot.insights, messagesToHandle: countClientSituation(searchedItems, "MESSAGE"), documentsToReview: countClientSituation(searchedItems, "DOCUMENT") }
    : snapshot.insights;
  const resumeDraft = Boolean(project && isResumeRequestStatus(project.status));
  const mastPrimaryHref = resumeDraft && project ? project.href : `/${locale}/besoin${selectedQuery}`;
  const mastPrimaryLabel = resumeDraft ? c.resumeRequest : c.primaryNeed;
  const t = homeOverviewCopy[locale];
  const pendingDecisions = counts?.pendingDecisions ?? 0;
  const todoRows = sortByUrgency(buildClientHomeTodoRows({
    items: searchedItems,
    // A need still being matched waits for Matricia, not for the client.
    featured: project && (resumeDraft || project.quoteCount > 0) ? project : null,
    pendingDecisions,
    locale,
    organizationQuery: selectedQuery,
    nextStepLabel: project && project.quoteCount > 0 ? t.offersReceived(project.quoteCount) : t.hints.need,
    decisionsLabel: t.decisionsLabel(pendingDecisions),
  }), Number.POSITIVE_INFINITY);
  const deadlines = toClientDeadlineRows({
    items: searchedItems,
    milestone: insights.nextMilestoneTitle ? { title: insights.nextMilestoneTitle, dueAt: insights.nextMilestoneDue } : null,
    missionsHref: `/${locale}/client/missions${selectedQuery}`,
    now,
    organizationQuery: selectedQuery,
    limit: 5,
  });
  const emptyHome = isEmptyHome({ counts, actionCount: searchedItems.length, health: extras?.health ?? { status: "unavailable" }, hasFeaturedProject: Boolean(project) });
  const notifCount = summary.total > 0 ? Math.min(summary.total, 9) : 0;

  const helloName = organizationName?.trim()
    ? organizationDisplayLabel(organizationName, locale)
    : space.space;
  const messagesUnread = insights.messagesToHandle !== null && insights.messagesToHandle > 0;
  const accountInitial = (helloName.slice(0, 2) || userEmail?.slice(0, 1) || "M").toUpperCase();

  return (
    <div dir={locale === "ar" ? "rtl" : "ltr"} className="client-workspace">
      <aside className="client-side" aria-label={c.navHome}>
        <Link href={`/${locale}/tableau-de-bord${selectedQuery}`} className="client-brand">
          <span className="client-brand-mark" aria-hidden><MatriciaMark /></span>
          <span>
            <strong>Matricia</strong>
            <small>{c.brandTagline}</small>
          </span>
        </Link>
        <ClientWorkspaceNav locale={locale} selectedQuery={selectedQuery} messagesUnread={messagesUnread} active="home" />
        <p className="client-side-script">{c.brandFooter}</p>
      </aside>

      <div className="client-frame">
        <div className="client-scene" aria-hidden>
          <div className="client-scene-arch" />
          <div className="client-scene-palms" />
          <div className="client-scene-pattern" />
        </div>
        <div className="client-topbar client-home-topbar">
          <WorkspaceMobileNav
            locale={locale}
            title={locale === "ar" ? "قائمة المساحة" : "Menu de l’espace"}
            description={locale === "ar" ? "التنقل في مساحة العميل" : "Navigation de l’espace client"}
            triggerLabel={locale === "ar" ? "فتح القائمة" : "Ouvrir le menu"}
          >
            <ClientWorkspaceNav locale={locale} selectedQuery={selectedQuery} messagesUnread={messagesUnread} active="home" />
          </WorkspaceMobileNav>
          <div className="client-top-org">{membershipSwitcher}</div>
          <form className="client-top-search client-shell-search" method="get" action={`/${locale}/client/recherche`} role="search" aria-label={c.searchLabel}>
            {selectedOrganizationId ? <input type="hidden" name="organizationId" value={selectedOrganizationId} /> : null}
            <Search aria-hidden className="size-4" />
            <label className="sr-only" htmlFor="client-home-search">{c.searchLabel}</label>
            <input id="client-home-search" name="q" defaultValue={search} placeholder={c.searchSpace} />
          </form>
          <div className="client-top-actions">
            <Link href={`/${locale}/notifications${selectedQuery}`} className="client-icon-btn" aria-label={c.notifications}>
              <Bell className="size-4" />
              {notifCount > 0 ? <span className="client-icon-badge" aria-hidden>{notifCount}</span> : null}
            </Link>
            <Link href={`/${alternate}/tableau-de-bord${selectedQuery}`} hrefLang={alternate} lang={alternate} className="client-lang-pair">{c.languagePair}</Link>
            <details className="client-account client-account-named">
              <summary aria-label={c.accountMenu}>
                <span className="client-account-avatar" aria-hidden>{accountInitial}</span>
                <span className="client-account-label">{helloName}</span>
              </summary>
              <div>
                <p dir="ltr">{userEmail ?? "—"}</p>
                <Link href={`/${alternate}/tableau-de-bord${selectedQuery}`} hrefLang={alternate} lang={alternate}>{c.languagePair}</Link>
                <Link href={`/${locale}/notifications${selectedQuery}`}>{c.notifications}</Link>
                <Link href={`/${locale}/securite/sessions`}>{m.sessionsCta}</Link>
                <form action={signOutAction}>
                  <input type="hidden" name="locale" value={locale} />
                  <Button type="submit" className="client-ghost-btn">{m.signOut}</Button>
                </form>
              </div>
            </details>
          </div>
        </div>

        <header className="client-ov-hello">
          <div>
            <h1>{helloName ? `${c.helloBonjour}, ${helloName}.` : `${c.helloBonjour}.`}</h1>
            <p>{c.helloLead}</p>
          </div>
          <Link href={mastPrimaryHref} className="client-need-cta">
            {mastPrimaryLabel}
            <ArrowUpRight aria-hidden className="size-4 rtl:-scale-x-100" />
          </Link>
          <p className="client-ov-ambition">{c.ambitionScript}</p>
        </header>

        <div className="client-page-standard">
        <main className="client-page">
          {showSignoutError ? <Alert variant="destructive"><AlertDescription>{m.signOutError}</AlertDescription></Alert> : null}
          {contextRejected ? <Alert variant="destructive"><AlertDescription>{m.contextRejected}</AlertDescription></Alert> : null}

          {emptyHome ? <ClientHomeWelcome locale={locale} query={selectedQuery} /> : (
            <>
              <div className="client-ov-row" data-row="focus">
                <HomeProjectCard locale={locale} query={selectedQuery} project={project} />
                <HomeTodoCard locale={locale} rows={todoRows} error={actionCenterError} errorText={m.feedError} />
                <HomeDecisionRing locale={locale} query={selectedQuery} counts={counts} />
              </div>
              <div className="client-ov-row" data-row="insight">
                <HomeProgressCard locale={locale} progress={extras?.progress ?? null} />
                <HomeCompareCard locale={locale} query={selectedQuery} comparison={extras?.comparison ?? null} project={project} />
              </div>
              <HomeTiles locale={locale} query={selectedQuery} insights={insights} />
              <div className="client-home-columns">
                {extras ? <ClientHomeHealth locale={locale} query={selectedQuery} health={extras.health} /> : null}
                <div className="client-ov-stack">
                  <ClientHomeCalendar locale={locale} query={selectedQuery} rows={deadlines} subscription={extras?.subscription ?? { status: "unavailable" }} />
                  {extras ? <ClientHomePlanLine locale={locale} query={selectedQuery} subscription={extras.subscription} /> : null}
                </div>
              </div>
            </>
          )}

          {snapshot.status === "error" ? <p role="alert" className="admin-notice">{snapshot.reason === "FORBIDDEN" ? c.snapshotForbidden : c.snapshotError}</p> : snapshot.partialSources?.length ? <div role="status" className="admin-notice">{snapshot.partialSources.map((item) => <p key={item.source}>{item.source === "missions" ? c.kpiMissions : c.kpiRequests} : {item.reason === "FORBIDDEN" ? c.snapshotForbidden : c.snapshotError}</p>)}</div> : null}
        </main>
        </div>
      </div>
    </div>
  );
}
