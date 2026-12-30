import Link from "next/link";
import { MatriciaMark } from "@/modules/shared/ui/matricia-mark";
import { safeReturnPath } from "@/modules/shared/lib/auth/return-path";
import { queryWithWorkspace, translateLocalPath, withDashboardWorkspaceHint } from "@/modules/shared/lib/auth/workspace-navigation";
import { Bell, Search } from "lucide-react";
import { HashAwareLink, WorkspaceHashScroll } from "@/modules/shared/ui/hash-nav";
import { Suspense, type ReactNode } from "react";
import { ProviderLanguageLinks } from "./provider-language-links";
import { ProviderOrganizationSelector } from "./provider-organization-selector";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceAccountMenu } from "@/modules/shared/ui/workspace-account-menu";
import { WorkspaceMobileNav } from "@/modules/shared/ui/workspace-mobile-nav";
import { buildProviderGrowthNav, buildProviderNav, buildProviderSectionTabs, isProviderGrowthPage, providerSectionOf, type ProviderNavKey } from "@/modules/provider/ui/provider-nav";
import { ProviderSectionTabs } from "./provider-section-tabs";
import { providerSectionObjective, type ProviderObjectiveStatus } from "@/modules/provider/data/home/page-objective";
import { ProviderObjectiveStatusBar } from "@/modules/provider/screens/home/page-objective";
import "@/modules/client/ui/client-experience.css";
import "./provider-experience.css";
import "@/modules/shared/ui/workspace-standard.css";

export type { ProviderNavKey };

const routeByActive: Record<ProviderNavKey, string> = {
  home: "tableau-de-bord",
  qualify: "sous-traitant/qualification",
  questionnaires: "sous-traitant/qualification",
  services: "sous-traitant/services",
  consult: "sous-traitant/consultations",
  quotes: "sous-traitant/devis",
  missions: "sous-traitant/missions",
  contracts: "sous-traitant/contrats",
  planning: "sous-traitant/planning",
  documents: "sous-traitant/documents",
  billing: "sous-traitant/facturation",
  disputes: "sous-traitant/litiges",
  purchases: "sous-traitant/mode-client",
  reputation: "sous-traitant/reputation",
  marketing: "sous-traitant/marketing",
  inviteClient: "sous-traitant/inviter-client",
  messages: "sous-traitant/messages",
  modeClient: "sous-traitant/mode-client",
  company: "sous-traitant/entreprise",
  settings: "sous-traitant/parametres",
};

export function ProviderAppShell({
  locale,
  selectedQuery,
  languagePath,
  organizations=[],
  selectedOrganizationId,
  userEmail,
  active,
  title,
  lead,
  kicker,
  actions,
  objectiveStatus,
  ownHeader = false,
  children,
}: {
  locale: Locale;
  selectedQuery: string;
  languagePath?: string;
  organizations?:readonly {id:string;name:string}[];
  selectedOrganizationId: string | null;
  userEmail: string | null;
  active: ProviderNavKey;
  title?: string;
  lead?: string;
  kicker?: string;
  actions?: ReactNode;
  /** Page-computed "où vous en êtes" when the shared snapshot has no fact for this page (messages). */
  objectiveStatus?: ProviderObjectiveStatus | null;
  /** The page writes its own title, status and restriction: the home greets the company by name. */
  ownHeader?: boolean;
  children: ReactNode;
}): ReactNode {
  const c = providerCopy(locale);
  const nav = buildProviderNav(locale, selectedQuery);
  const alternate = locale === "fr" ? "ar" : "fr";
  const route = routeByActive[active];
  const notificationsQuery = queryWithWorkspace(selectedQuery, "provider");
  const currentPath = safeReturnPath(languagePath, locale);
  const providerHomeHref = withDashboardWorkspaceHint(`/${locale}/tableau-de-bord${selectedQuery}`, locale, "provider");
  const homeHref = withDashboardWorkspaceHint(currentPath ?? `/${locale}/${route}${selectedQuery}`, locale, "provider");
  const altHref = translateLocalPath(homeHref, locale, alternate);
  const isGrowth = isProviderGrowthPage(active);
  const growth = buildProviderGrowthNav(locale, selectedQuery);
  const activeSection = providerSectionOf[active];
  const section = buildProviderSectionTabs(locale, selectedQuery, active);
  // Every page states its menu, its objective, then where the provider stands (refonte V2, phase 1).
  const menuLabel = isGrowth ? growth.label : nav.find((item) => item.key === activeSection)?.label ?? title;
  // With a tab row the highlighted tab already names the page: no second, differently-worded title.
  // A menu root page is named by its menu only; a sub-page without tabs adds its own name.
  const pageLabel = section.tabs.length < 2 && active !== activeSection && title && title !== menuLabel ? title : null;
  const objective = isGrowth ? lead : activeSection ? providerSectionObjective(activeSection, locale) : lead;

  return (
    <div dir={locale === "ar" ? "rtl" : "ltr"} className="client-workspace provider-workspace">
      <WorkspaceHashScroll />
      <aside className="client-side" aria-label={c.space}>
        <Link href={providerHomeHref} className="client-brand">
          <span className="client-brand-mark" aria-hidden><MatriciaMark /></span>
          <span>
            <strong>Matricia</strong>
            <small className="provider-brand-space">{c.brandSpace}</small>
          </span>
        </Link>
        <nav className="client-side-nav">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.key} href={item.href} data-active={!isGrowth && item.key === activeSection ? "true" : undefined} aria-current={!isGrowth && item.key === activeSection ? "page" : undefined}>
                <Icon aria-hidden className="size-4" />
                {item.label}
              </Link>
            );
          })}
          <div className="provider-growth-nav" role="group" aria-label={growth.label}>
            <p className="client-side-nav-label">{growth.label}</p>
            {growth.items.map((item) => (
              <Link key={item.key} href={item.href} data-active={item.key === active ? "true" : undefined} aria-current={item.key === active ? "page" : undefined}>{item.label}</Link>
            ))}
          </div>
        </nav>
        <p className="client-side-script">{c.brandFooter}</p>
      </aside>
      <div className="client-frame">
        <div className="client-scene" aria-hidden>
          <div className="client-scene-arch" />
          <div className="client-scene-palms" />
        </div>
        <div className="client-topbar">
          <WorkspaceMobileNav
            locale={locale}
            title={locale === "ar" ? "قائمة المهني" : "Menu professionnel"}
            description={c.space}
            triggerLabel={locale === "ar" ? "فتح القائمة" : "Ouvrir le menu"}
          >
            <nav className="client-side-nav" aria-label={c.space}>
              {nav.map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.key} href={item.href} data-active={!isGrowth && item.key === activeSection ? "true" : undefined} aria-current={!isGrowth && item.key === activeSection ? "page" : undefined}>
                    <Icon aria-hidden className="size-4" />
                    {item.label}
                  </Link>
                );
              })}
              <div className="provider-growth-nav" role="group" aria-label={growth.label}>
                <p className="client-side-nav-label">{growth.label}</p>
                {growth.items.map((item) => (
                  <Link key={item.key} href={item.href} data-active={item.key === active ? "true" : undefined} aria-current={item.key === active ? "page" : undefined}>{item.label}</Link>
                ))}
              </div>
            </nav>
          </WorkspaceMobileNav>
          <form
            className="client-top-search client-shell-search provider-shell-search"
            method="get"
            action={`/${locale}/sous-traitant/consultations`}
            role="search"
            aria-label={c.searchConsult}
          >
            {selectedOrganizationId ? <input type="hidden" name="organizationId" value={selectedOrganizationId} /> : null}
            <Search aria-hidden className="size-4" />
            <label className="sr-only" htmlFor="provider-shell-search">{c.searchConsult}</label>
            <input id="provider-shell-search" name="q" placeholder={c.searchGlobal} />
          </form>
          {organizations.length ? (
            <ProviderOrganizationSelector
              locale={locale}
              organizations={organizations}
              selectedOrganizationId={selectedOrganizationId}
              returnPath={languagePath ?? `/${locale}/${route}`}
              active={active}
            />
          ) : null}
          <Link href={`/${locale}/notifications${notificationsQuery}`} className="client-icon-btn" aria-label={locale === "ar" ? "الإشعارات" : "Notifications"}>
            <Bell className="size-4" />
          </Link>
          <Suspense fallback={<nav className="client-lang-switch" aria-label={locale === "ar" ? "اللغة" : "Langue"}><Link href={homeHref} aria-current="page">{locale.toUpperCase()}</Link><Link href={altHref}>{alternate.toUpperCase()}</Link></nav>}>
            <ProviderLanguageLinks locale={locale} fallback={homeHref} />
          </Suspense>
          <WorkspaceAccountMenu
            workspace="provider"
            locale={locale}
            userEmail={userEmail}
            returnTo={homeHref}
            fallbackInitial="P"
            label={c.space}
          />
        </div>
        {menuLabel && !ownHeader ? (
          <header className="client-mast provider-mast">
            <div>
              <h1>{menuLabel}{pageLabel ? <span className="provider-mast-page"> · {pageLabel}</span> : null}</h1>
              {objective ? <p className="provider-mast-objective"><strong>{locale === "ar" ? "الهدف:" : "Objectif :"}</strong> {objective}</p> : null}
            </div>
            {actions || kicker ? (
              <div className="client-offer-actions provider-mast-actions">
                {kicker ? <span className="mat-status provider-mast-status">{kicker}</span> : null}
                {actions}
              </div>
            ) : null}
          </header>
        ) : null}
        {selectedOrganizationId && activeSection && !ownHeader ? (
          <Suspense fallback={null}>
            <ProviderObjectiveStatusBar section={activeSection} locale={locale} organizationId={selectedOrganizationId} query={selectedQuery} override={objectiveStatus ?? null} restrictionOnly={isGrowth} />
          </Suspense>
        ) : null}
        <ProviderSectionTabs label={section.label} tabs={section.tabs} active={active} />
        <div className="provider-page-standard">{children}</div>
      </div>
    </div>
  );
}

export function ProviderActions({ href, label }: { href: string; label: string }) {
  return <HashAwareLink href={href} className="client-cta">{label} <span aria-hidden className="inline-block rtl:rotate-180">→</span></HashAwareLink>;
}
