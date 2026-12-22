import { isDemoAccountEmail } from "@/modules/shared/lib/demo-account";
import Link from "next/link";
import { safeReturnPath } from "@/modules/shared/lib/auth/return-path";
import { translateLocalPath } from "@/modules/shared/lib/auth/workspace-navigation";
import { Bell, BookOpen, Lock, Search } from "lucide-react";
import type { ReactNode } from "react";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import { buildFranchiseNav, buildFranchiseSectionTabs, FRANCHISE_ROUTE_BY_PAGE, franchiseSectionOf, type FranchiseNavKey } from "@/modules/franchise/ui/franchise-nav";
import { HashAwareLink, WorkspaceHashScroll } from "@/modules/shared/ui/hash-nav";
import { WorkspaceAccountMenu } from "@/modules/shared/ui/workspace-account-menu";
import { WorkspaceMobileNav } from "@/modules/shared/ui/workspace-mobile-nav";
import { FranchiseGoalBanner, type FranchiseNextAction } from "./franchise-page-goal";
import { FranchiseMandateSelector } from "./franchise-access-state";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import "@/modules/client/ui/client-experience.css";
import "./franchise-experience.css";
import "./franchise-page-standard.css";

export type { FranchiseNavKey };

const DOCK_LABELS: Partial<Record<string, readonly [string, string]>> = {
  home: ["Accueil", "الرئيسية"],
  library: ["Bibliothèque", "المكتبة"],
  network: ["Réseau", "الشبكة"],
  requests: ["Demandes", "الطلبات"],
  mandate: ["Mandat", "التفويض"],
};

export function FranchiseAppShell({
  locale,
  selectedQuery,
  languagePath,
  selectedOrganizationId,
  userEmail,
  active,
  title,
  lead,
  kicker,
  actions,
  mandateName,
  mandates,
  sceneHero = false,
  mandateReady = true,
  status,
  nextAction,
  children,
}: {
  locale: Locale;
  selectedQuery: string;
  languagePath?: string;
  selectedOrganizationId: string | null;
  userEmail: string | null;
  active: FranchiseNavKey;
  title?: string;
  lead?: string;
  kicker?: string;
  actions?: ReactNode;
  mandateName?: string | null;
  mandates?: Array<{id:string;organizationId:string;label:string}> | undefined;
  /** Accepted for compatibility; every franchise page uses the same header template. */
  sceneHero?: boolean;
  /** When false, only surfaces that explain or regularize access stay in the menu. */
  mandateReady?: boolean;
  /** « Où vous en êtes » line of the goal banner. */
  status?: string | undefined;
  /** The single main action of the page. */
  nextAction?: FranchiseNextAction | undefined;
  children: ReactNode;
}): ReactNode {
  const c = franchiseCopy(locale);
  const n = libraryCopy(locale);
  const currentPath = safeReturnPath(languagePath, locale);
  const selectedFranchiseId = new URLSearchParams(selectedQuery.replace(/^\?/, "")).get("franchiseId");
  const nav = buildFranchiseNav(locale, selectedQuery, { mandateReady });
  const routeByActive = FRANCHISE_ROUTE_BY_PAGE;
  const activeSection = franchiseSectionOf(active);
  const sectionTabs = buildFranchiseSectionTabs(locale, selectedQuery, active, { mandateReady });

  return (
    <div dir={locale === "ar" ? "rtl" : "ltr"} className="client-workspace franchise-workspace">
      <WorkspaceHashScroll />
      <aside className="client-side" aria-label={c.space}>
        <Link href={`/${locale}/franchise/accueil${selectedQuery}`} className="client-brand">
          <span className="client-brand-mark" aria-hidden>
            <svg viewBox="0 0 32 32" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 28V16a11 11 0 0 1 22 0v12" />
              <path d="M12 28V18a4 4 0 0 1 8 0v10" />
            </svg>
          </span>
          <span>
            <strong>Matricia</strong>
            <small>{n.brandSpace}</small>
          </span>
        </Link>
        <nav className="client-side-nav">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.key} href={item.href} data-active={item.key === activeSection ? "true" : undefined} aria-current={item.key === activeSection ? "page" : undefined}>
                <Icon aria-hidden className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <p className="client-side-foot"><span aria-hidden>◆</span>{n.sideFoot}</p>
      </aside>
      <div className="client-frame">
        <div className="client-scene" aria-hidden>
          <div className="client-scene-arch" />
          <div className="client-scene-palms" />
          <div className="client-scene-pattern" />
        </div>
        {isDemoAccountEmail(userEmail) ? (
          <p className="franchise-demo-notice" role="note">
            <strong>{locale === "ar" ? "فضاء تجريبي" : "Espace de démonstration"}</strong>{" "}
            {locale === "ar" ? "الأسماء والأرقام والوثائق المعروضة وهمية ولا تخص أي امتياز حقيقي." : "Les noms, chiffres et documents affichés sont fictifs et n'appartiennent à aucune franchise réelle."}
          </p>
        ) : null}
        <div className="client-topbar franchise-topbar">
          <Link href={`/${locale}/franchise/accueil${selectedQuery}`} className="franchise-mobile-brand" aria-label="Matricia">
            <strong>Matricia</strong>
            <small>{n.brandSpace}</small>
          </Link>
          {mandateName ? (
            <span className="franchise-mandate-chip">
              <span className="franchise-mandate-chip-icon" aria-hidden>
                <BookOpen className="size-3.5" />
              </span>
              <span>
                <small>{n.mandateChip}</small>
                <strong>{mandateName}</strong>
              </span>
              <Lock className="size-3.5 franchise-mandate-lock" aria-hidden />
            </span>
          ) : null}
          <form className="client-top-search client-shell-search" method="get" action={`/${locale}/franchise/recherche`} role="search" aria-label={n.search}>
            {selectedOrganizationId ? <input type="hidden" name="organizationId" value={selectedOrganizationId} /> : null}
            {selectedFranchiseId ? <input type="hidden" name="franchiseId" value={selectedFranchiseId} /> : null}
            <Search aria-hidden className="size-4" />
            <label className="sr-only" htmlFor="franchise-shell-search">{n.search}</label>
            <input id="franchise-shell-search" name="q" placeholder={n.search} />
          </form>
          <Link href={`/${locale}/franchise/recherche${selectedQuery}`} className="client-icon-btn franchise-mobile-search" aria-label={n.search}>
            <Search aria-hidden className="size-4" />
          </Link>
          <Link href={`/${locale}/franchise/notifications${selectedQuery}`} className="client-icon-btn" aria-label={locale === "ar" ? "الإشعارات" : "Notifications"}>
            <Bell className="size-4" />
            <span className="franchise-notify-dot" aria-hidden />
          </Link>
          <nav className="client-lang-switch" aria-label={n.language}>
            <Link href={currentPath ? (locale === "fr" ? currentPath : translateLocalPath(currentPath, locale, "fr")) : `/fr/franchise/${routeByActive[active]}${selectedQuery}`} aria-current={locale === "fr" ? "page" : undefined}>FR</Link>
            <span aria-hidden>|</span>
            <Link href={currentPath ? (locale === "ar" ? currentPath : translateLocalPath(currentPath, locale, "ar")) : `/ar/franchise/${routeByActive[active]}${selectedQuery}`} aria-current={locale === "ar" ? "page" : undefined}>AR</Link>
          </nav>
          <WorkspaceAccountMenu
            workspace="franchise"
            locale={locale}
            userEmail={userEmail}
            returnTo={currentPath ?? `/${locale}/franchise/accueil${selectedQuery}`}
            fallbackInitial="F"
            label={n.account}
            displayName={n.account}
            className="client-account client-account-named"
          />
        </div>
        <nav className="franchise-mobile-dock" aria-label={n.navHome}>
          {nav.filter((item) => (mandateReady ? ["home", "library", "network", "requests"] : ["home", "mandate"]).includes(item.key)).map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.key} href={item.href} data-active={item.key === activeSection ? "true" : undefined}>
                <Icon aria-hidden className="size-4" />
                {/* Short labels: « Ma bibliothèque » or « Réseau de professionnels » were cut to « Ma biblioth… » at 360 px. */}
                <span aria-hidden>{DOCK_LABELS[item.key]?.[locale === "ar" ? 1 : 0] ?? item.label}</span>
                <span className="sr-only">{item.label}</span>
              </Link>
            );
          })}
          <WorkspaceMobileNav
            locale={locale}
            title={locale === "ar" ? "كل الأقسام" : "Tous les menus"}
            description={c.space}
            triggerLabel={locale === "ar" ? "المزيد" : "Plus"}
            triggerClassName="franchise-dock-more"
            triggerContent={
              <>
                <span aria-hidden>⋯</span>
                <span>{locale === "ar" ? "المزيد" : "Plus"}</span>
              </>
            }
          >
            <nav className="client-side-nav" aria-label={c.space}>
              {nav.map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.key} href={item.href} data-active={item.key === activeSection ? "true" : undefined}>
                    <Icon aria-hidden className="size-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </WorkspaceMobileNav>
        </nav>
        {title ? (
          <header className="client-mast franchise-mast">
            <div>
              {kicker ? <p className="sr-only">{kicker}</p> : null}
              <h1>{title}</h1>
              {lead ? <p>{lead}</p> : null}
            </div>
            {actions ? <div className="client-offer-actions">{actions}</div> : null}
          </header>
        ) : null}
        {sectionTabs.length > 0 ? (
          <nav className="franchise-section-tabs" aria-label={nav.find((item) => item.key === activeSection)?.label}>
            {sectionTabs.map((tab) => (
              <Link key={tab.key} href={tab.href} aria-current={tab.key === active ? "page" : undefined}>{tab.label}</Link>
            ))}
          </nav>
        ) : null}
        {title ? <FranchiseGoalBanner locale={locale} active={active} status={status} nextAction={nextAction} /> : null}
        <FranchiseMandateSelector locale={locale} mandates={mandates ?? []} organizationId={selectedOrganizationId} selectedFranchiseId={selectedFranchiseId} returnPath={currentPath ?? `/${locale}/franchise/${routeByActive[active]}`} />
        <div className="franchise-page-standard">{children}</div>
      </div>
    </div>
  );
}

export function FranchiseActions({ href, label }: { href: string; label: string }) {
  return <HashAwareLink href={href} className="client-cta">{label}</HashAwareLink>;
}
