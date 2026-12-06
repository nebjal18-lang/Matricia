import Link from "next/link";
import { translateLocalPath } from "@/modules/shared/lib/auth/workspace-navigation";
import { Activity, Bell, Briefcase, Building2, Home, Landmark, Layers, Search, Settings, ShoppingCart, Users } from "lucide-react";
import type { ReactNode } from "react";
import { adminCopy } from "@/modules/admin/data/spaces/copy";
import { type AdminNavKey } from "@/modules/admin/ui/admin-nav";
import { buildAdminSections, resolveAdminSection } from "@/modules/admin/ui/admin-sections";
import { AdminSearchShortcut } from "@/modules/admin/ui/admin-search-shortcut";
import { AdminSideGroup } from "@/modules/admin/ui/admin-side-group";
import { WorkspaceAccountMenu } from "@/modules/shared/ui/workspace-account-menu";
import { WorkspaceMobileNav } from "@/modules/shared/ui/workspace-mobile-nav";
import { WorkspaceHashScroll } from "@/modules/shared/ui/hash-nav";
import { SpaceSceneHero } from "@/modules/shared/ui/space-scene-hero";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import "@/modules/client/ui/client-experience.css";
import "@/modules/admin/ui/admin-experience.css";
import "@/modules/admin/ui/admin-page-standard.css";
import "@/modules/shared/shell/admin-experience.css";

export type { AdminNavKey };

export function AdminAppShell({
  locale,
  selectedQuery,
  selectedOrganizationId,
  userEmail,
  active,
  searchAction,
  searchPlaceholder,
  alternateHref,
  title,
  lead,
  kicker,
  kickerTone = "mint",
  crumb,
  actions,
  actorCurrent,
  parcoursCurrent,
  sceneHero = false,
  children,
  mainLandmark = true,
}: {
  locale: Locale;
  selectedQuery: string;
  selectedOrganizationId: string | null;
  userEmail: string | null;
  active: AdminNavKey;
  searchAction?: string;
  searchPlaceholder?: string;
  alternateHref: string;
  title?: string;
  lead?: string;
  kicker?: string;
  /** Tone du badge statut (ACTIVE → mint/ok lisible). */
  kickerTone?: "mint" | "sky" | "peach" | "violet" | "ok" | "warn" | "danger" | "neutral";
  crumb?: ReactNode;
  actions?: ReactNode;
  actorCurrent?: string;
  parcoursCurrent?: string;
  /** Photo hero mast — actor identity fiches only. */
  sceneHero?: boolean;
  children: ReactNode;
  /** Shell owns the single page `<main>` by default. Pass false only for rare embed cases. */
  mainLandmark?: boolean;
}): ReactNode {
  const c = adminCopy(locale);
  const alternate = locale === "fr" ? "ar" : "fr";
  const q = selectedQuery;
  const p = `/${locale}`;
  const sections = buildAdminSections(locale, q);
  const currentPath = (alternateHref.split("/administration/")[1] ?? "").split("?")[0] ?? "";
  const currentSection = resolveAdminSection(active, currentPath);
  const typeOf = (href: string) => new URLSearchParams(href.split("?")[1]?.split("#")[0] ?? "").get("type");
  const currentType = typeOf(alternateHref);
  const isCurrentLink = (href: string) => {
    if (href.includes("#")) return false;
    const linkPath = (href.split("/administration/")[1] ?? "").split("?")[0] ?? "";
    return linkPath.length > 0 && linkPath === currentPath && typeOf(href) === currentType;
  };
  const sectionIcons = { overview: Home, companies: Users, business: Briefcase, subscriptions: Layers, volume: ShoppingCart, finance: Landmark, administration: Settings } as const;
  const Frame = mainLandmark ? "main" : "div";
  const sideNav = (
    <nav className="client-side-nav" aria-label={c.space}>
      {sections.map((section) => {
        const Icon = sectionIcons[section.key];
        if (section.links.length === 0) {
          return (
            <Link key={section.key} href={section.href} data-active={section.key === currentSection ? "true" : undefined} aria-current={section.key === currentSection ? "page" : undefined}>
              <Icon aria-hidden className="size-4" />
              {section.label}
            </Link>
          );
        }
        return (
          <AdminSideGroup key={section.key} label={section.label} active={section.key === currentSection} icon={<Icon aria-hidden className="size-4" />}>
            {section.links.map((link) => {
              const current = isCurrentLink(link.href) || actorCurrent === link.id || parcoursCurrent === link.id;
              return (
                <Link key={link.id} href={link.href} data-current={current ? "true" : undefined} aria-current={current ? "page" : undefined}>{link.label}</Link>
              );
            })}
          </AdminSideGroup>
        );
      })}
    </nav>
  );

  return (
    <div dir={locale === "ar" ? "rtl" : "ltr"} className="client-workspace admin-workspace">
      <aside className="client-side">
        <Link href={`${p}/administration/command-center${q}`} className="client-brand">
          <span className="client-brand-mark" aria-hidden>
            <svg viewBox="0 0 32 32" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 28V16a11 11 0 0 1 22 0v12" />
              <path d="M12 28V18a4 4 0 0 1 8 0v10" />
            </svg>
          </span>
          <span>
            <strong>Matricia</strong>
            <small>{c.space}</small>
          </span>
        </Link>
        {sideNav}
        <p className="client-side-foot"><span aria-hidden>◆</span>{locale === "ar" ? "منصة لريادة الأعمال معاً" : "Une plateforme pour entreprendre demain, ensemble."}</p>
      </aside>
      <Frame className="client-frame">
        <div className="client-scene" aria-hidden>
          <div className="client-scene-arch" />
          <div className="client-scene-palms" />
          <div className="client-scene-pattern" />
        </div>
        <div className="client-topbar">
          <WorkspaceMobileNav
            locale={locale}
            title={locale === "ar" ? "قائمة الإدارة" : "Menu administration"}
            description={c.space}
            triggerLabel={locale === "ar" ? "فتح القائمة" : "Ouvrir le menu"}
          >
            {sideNav}
          </WorkspaceMobileNav>
          <form className="client-top-search admin-shell-search" method="get" action={searchAction ?? `${p}/administration/command-center`} role="search" aria-label={searchPlaceholder ?? c.search}>
            {selectedOrganizationId ? <input type="hidden" name="organizationId" value={selectedOrganizationId} /> : null}
            <Search aria-hidden className="size-4" />
            <label className="sr-only" htmlFor="admin-shell-search">{searchPlaceholder ?? c.search}</label>
            <input id="admin-shell-search" name="q" placeholder={searchPlaceholder ?? c.search} aria-keyshortcuts="Control+K Meta+K /" aria-describedby="admin-shell-search-hint" />
            <kbd id="admin-shell-search-hint" className="admin-search-kbd" aria-label={locale === "ar" ? "اختصار: Ctrl + K" : "Raccourci : Ctrl + K"}>Ctrl K</kbd>
            <AdminSearchShortcut inputId="admin-shell-search" />
          </form>
          <Link href={alternateHref} hrefLang={alternate} className="admin-lang">
            <span data-active={locale === "fr" ? "true" : undefined}>{c.langFr}</span>
            <span aria-hidden>|</span>
            <span data-active={locale === "ar" ? "true" : undefined}>{c.langAr}</span>
          </Link>
          <Link href={`${p}/notifications${q}`} className="client-icon-btn" aria-label={locale === "ar" ? "الإشعارات" : "Notifications"}><Bell className="size-4" /></Link>
          <Link href={`${p}/administration/operations${q}`} className="client-icon-btn" aria-label={locale === "ar" ? "الإشراف على العمليات" : "Supervision des opérations"} title={locale === "ar" ? "الإشراف على العمليات" : "Supervision des opérations"}><Activity className="size-4" /></Link>
          <WorkspaceAccountMenu
            locale={locale}
            userEmail={userEmail}
            returnTo={translateLocalPath(alternateHref, alternate, locale)}
            fallbackInitial="A"
            label={c.administrator}
            workspace="administration"
          />
        </div>
        {new URL(alternateHref, "https://matricia.invalid").searchParams.get("navigation") === "role-fallback" ? <p role="status" className="m-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">{locale === "ar" ? "الصفحة المطلوبة غير متاحة بصلاحياتكم. تم فتح مساحتكم المسموح بها." : "La page demandée ne correspond pas à vos habilitations. Votre espace autorisé a été ouvert."}</p> : null}
        {crumb ? <div className="admin-crumb">{crumb}</div> : null}
        {title && sceneHero ? (
          <div className="admin-scene-mast">
            <SpaceSceneHero
              sceneSrc="/scenes/arch-city.png"
              title={title}
              meta={lead}
              badge={kicker ? <span className="mat-status" data-tone={kickerTone}>{kicker}</span> : undefined}
              actions={actions}
              priority
            />
          </div>
        ) : title ? (
          <header className="client-mast">
            <div>
            <h1>{title}</h1>
              {lead ? <p>{lead}</p> : null}
            </div>
            <div className="client-offer-actions">
              {actions}
              {kicker ? <span className="mat-status" data-tone={kickerTone === "sky" ? "ok" : kickerTone}>{kicker}</span> : null}
            </div>
          </header>
        ) : null}
        <WorkspaceHashScroll />
        <div className="admin-page-standard">{children}</div>
      </Frame>
    </div>
  );
}

export function AdminCrumb({
  locale,
  query,
  current,
  organizationName,
  items,
}: {
  locale: Locale;
  query: string;
  current?: string;
  organizationName?: string;
  items?: Array<{ href?: string; label: string }>;
}) {
  const c = adminCopy(locale);
  if (items) {
    return (
      <nav className="client-crumb" aria-label={c.navActors}>
        {items.map((item, index) => (
          <span key={`${item.label}-${index}`}>
            {index > 0 ? <span aria-hidden> / </span> : null}
            {item.href ? <Link href={item.href}>{item.label}</Link> : <span>{item.label}</span>}
          </span>
        ))}
      </nav>
    );
  }
  return (
    <nav className="client-crumb" aria-label={c.navActors}>
      <Link href={`/${locale}/administration/command-center${query}`}>{c.crumbAdmin}</Link>
      <span aria-hidden>/</span>
      <Link href={`/${locale}/administration/acteurs${query}`}>{c.navActors}</Link>
      {organizationName ? <><span aria-hidden>/</span><Link href={`/${locale}/administration/entreprises${query}`}>{organizationName}</Link></> : <><span aria-hidden>/</span><Link href={`/${locale}/administration/entreprises${query}`}>{c.crumbOrgs}</Link></>}
      {current ? <><span aria-hidden>/</span><span>{current}</span></> : null}
    </nav>
  );
}

export function AdminOrgActions({ href, label, tone = "primary" }: { href: string; label: string; tone?: "primary" | "danger" | "ghost" }) {
  return <Link href={href} className={tone === "danger" ? "admin-danger-cta" : tone === "ghost" ? "client-ghost-link" : "admin-primary-cta"}>{label}</Link>;
}

export function AdminBrandMark() {
  return <Building2 className="size-4" aria-hidden />;
}
