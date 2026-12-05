import Image from "next/image";
import { safeReturnPath } from "@/modules/shared/lib/auth/return-path";
import Link from "next/link";
import { translateLocalPath } from "@/modules/shared/lib/auth/workspace-navigation";
import { Bell, Search } from "lucide-react";
import type { ReactNode } from "react";
import { clientDashboardCopy } from "@/modules/client/data/home/copy";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { organizationDisplayLabel } from "@/modules/shared/lib/directory-presentation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ClientNavKey } from "@/modules/client/ui/client-nav";
import { buildClientNav, clientNavEntryFor } from "@/modules/client/ui/client-nav";
import { ClientSectionTabs, ClientWorkspaceNav } from "@/modules/client/ui/client-workspace-nav";
import { WorkspaceHashScroll } from "@/modules/shared/ui/hash-nav";
import { WorkspaceAccountMenu } from "@/modules/shared/ui/workspace-account-menu";
import { WorkspaceMobileNav } from "@/modules/shared/ui/workspace-mobile-nav";
import { SpaceSceneHero } from "@/modules/shared/ui/space-scene-hero";
import "./client-experience.css";
import "./client-page-standard.css";

export type { ClientNavKey };

function localeSwitchHref(locale: Locale, selectedQuery: string, active?: ClientNavKey) {
  const alternate: Locale = locale === "fr" ? "ar" : "fr";
  const items = buildClientNav({ locale: alternate, selectedQuery });
  const match = active ? items.find((item) => item.key === active) : null;
  return match?.href ?? `/${alternate}/tableau-de-bord${selectedQuery}`;
}

export function ClientAppShell({
  locale,
  selectedQuery,
  selectedOrganizationId,
  userEmail,
  organizationName,
  organizations = [],
  active,
  languagePath,
  searchAction,
  searchQuery = "",
  title,
  lead,
  kicker,
  actions,
  messagesUnread,
  theme = "default",
  sceneHero = false,
  children,
}: {
  locale: Locale;
  selectedQuery: string;
  selectedOrganizationId: string | null;
  userEmail: string | null;
  organizationName?: string | null;
  organizations?: Array<{ id: string; name: string }>;
  active?: ClientNavKey;
  messagesUnread?: boolean;
  languagePath?: string;
  searchAction?: string;
  searchQuery?: string;
  title?: string;
  lead?: string;
  kicker?: string;
  actions?: ReactNode;
  theme?: "default" | "follow";
  /** Photo hero mast — identity hubs only (home / org / dossiers). */
  sceneHero?: boolean;
  children: ReactNode;
}): ReactNode {
  const c = clientDashboardCopy[locale];
  const space = spaceCopy(locale);
  const alternate: Locale = locale === "fr" ? "ar" : "fr";
  const searchPath = searchAction ?? `/${locale}/client/recherche`;
  const accountLabel = organizationName?.trim()
    ? organizationDisplayLabel(organizationName, locale)
    : space.space;
  const currentPath = safeReturnPath(languagePath,locale);
  const langHref = currentPath ? translateLocalPath(currentPath, locale, alternate) : localeSwitchHref(locale, selectedQuery, active);
  const switchBase = (currentPath ?? `/${locale}/tableau-de-bord`).split("?")[0]!;
  const entryKey = clientNavEntryFor(active);
  // Single header template: section eyebrow, title, one-sentence purpose, primary action.
  const sectionLabel = (entryKey ? buildClientNav({ locale, selectedQuery }).find((item) => item.key === entryKey)?.label : undefined) ?? space.space;

  return (
    <div dir={locale === "ar" ? "rtl" : "ltr"} className="client-workspace" data-theme={theme}>
      <WorkspaceHashScroll />
      <aside className="client-side" aria-label={c.navHome}>
        <Link href={`/${locale}/tableau-de-bord${selectedQuery}`} className="client-brand">
          <span className="client-brand-mark" aria-hidden>
            M
          </span>
          <span>
            <strong>Matricia</strong>
            <small>{c.brandTagline}</small>
          </span>
        </Link>
        <ClientWorkspaceNav locale={locale} selectedQuery={selectedQuery} messagesUnread={messagesUnread} active={active} />
        <figure className="client-side-art">
          <Image src="/scenes/arch-city.png" alt="" width={220} height={120} className="client-side-art-image" />
          <figcaption>{c.brandFooter}</figcaption>
        </figure>
      </aside>
      <div className="client-frame">
        <div className="client-scene" aria-hidden>
          <div className="client-scene-arch" />
          <div className="client-scene-palms" />
          <div className="client-scene-pattern" />
        </div>
        <div className="client-topbar client-shell-topbar">
          <WorkspaceMobileNav
            locale={locale}
            title={locale === "ar" ? "قائمة المساحة" : "Menu de l’espace"}
            description={locale === "ar" ? "التنقل في مساحة العميل" : "Navigation de l’espace client"}
            triggerLabel={locale === "ar" ? "فتح القائمة" : "Ouvrir le menu"}
          >
            <ClientWorkspaceNav locale={locale} selectedQuery={selectedQuery} messagesUnread={messagesUnread} active={active} />
          </WorkspaceMobileNav>
          <form className="client-top-search client-shell-search" method="get" action={searchPath} role="search" aria-label={c.searchLabel}>
            {selectedOrganizationId ? <input type="hidden" name="organizationId" value={selectedOrganizationId} /> : null}
            <Search aria-hidden className="size-4" />
            <label className="sr-only" htmlFor="client-shell-search">
              {c.searchLabel}
            </label>
            <input id="client-shell-search" name="q" defaultValue={searchQuery} placeholder={c.searchSpace} />
          </form>
          <div className="client-top-actions">
            {organizations.length > 1 ? (
              <details className="client-org-switch">
                <summary>{accountLabel}</summary>
                <ul>
                  {organizations.map((organization) => {
                    const current = organization.id === selectedOrganizationId;
                    const params = new URLSearchParams((currentPath ?? "").includes("?") ? (currentPath!.split("?")[1] ?? "") : "");
                    params.set("organizationId", organization.id);
                    const landHash =
                      switchBase.includes("/organisation") || switchBase.includes("/securite")
                        ? "#invitation"
                        : "";
                    const href = `${switchBase}?${params.toString()}${landHash}`;
                    return (
                      <li key={organization.id}>
                        {current ? <span data-selected="true">{organization.name}</span> : <Link href={href}>{organization.name}</Link>}
                      </li>
                    );
                  })}
                  <li><Link href={`/${locale}/organisation`}>{locale === "ar" ? "مؤسساتي" : "Mes organisations"}</Link></li>
                </ul>
              </details>
            ) : null}
            <Link href={`/${locale}/notifications${selectedQuery}`} className="client-icon-btn" aria-label={c.notifications}>
              <Bell className="size-4" />
            </Link>
            <Link href={langHref} hrefLang={alternate} lang={alternate} className="client-lang-pair">
              {c.languagePair}
            </Link>
            <WorkspaceAccountMenu
              workspace="client"
              locale={locale}
              userEmail={userEmail}
              returnTo={currentPath ?? `/${locale}/tableau-de-bord${selectedQuery}`}
              fallbackInitial="M"
              label={c.accountMenu}
              displayName={accountLabel}
              className="client-account client-account-named"
            />
          </div>
        </div>
        {title && sceneHero ? (
          <div className="client-scene-mast">
            <SpaceSceneHero
              sceneSrc="/scenes/arch-city.png"
              title={title}
              meta={lead}
              badge={kicker ? <span className="mat-status" data-tone="sky">{kicker}</span> : undefined}
              actions={actions}
              priority
            />
          </div>
        ) : title ? (
          <header className="client-mast">
            <div>
              <p className="client-space-label">{sectionLabel}</p>
              <h1>{title}</h1>
              {lead ? <p>{lead}</p> : null}
            </div>
            {actions ? <div className="client-offer-actions">{actions}</div> : null}
          </header>
        ) : null}
        <ClientSectionTabs locale={locale} selectedQuery={selectedQuery} active={active} />
        <div className="client-page-standard">{children}</div>
      </div>
    </div>
  );
}
