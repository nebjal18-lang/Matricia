import Link from "@/modules/shared/ui/intent-link";
import { clientDashboardCopy } from "@/modules/client/data/home/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import {
  buildClientPrimaryNav,
  buildClientSectionTabs,
  buildClientUtilityNav,
  clientNavEntryFor,
  clientSectionTabFor,
  type ClientNavItem,
  type ClientNavKey,
} from "@/modules/client/ui/client-nav";

function NavList({ items, active, label }: { items: ClientNavItem[]; active?: ClientNavKey; label: string }) {
  return (
    <nav className="client-side-nav" aria-label={label}>
      {items.map((item) => {
        const Icon = item.icon;
        const current = active && item.key === active;
        return (
          <Link key={item.key} href={item.href} data-active={current ? "true" : undefined} aria-current={current ? "page" : undefined}>
            <Icon aria-hidden className="size-4" />
            {item.label}
            {item.badge ? <span className="client-nav-dot" aria-hidden /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function ClientWorkspaceNav({
  locale,
  selectedQuery,
  messagesUnread,
  active,
}: {
  locale: Locale;
  selectedQuery: string;
  messagesUnread?: boolean;
  active?: ClientNavKey;
}) {
  const c = clientDashboardCopy[locale];
  const entry = clientNavEntryFor(active);
  const utility = buildClientUtilityNav({ locale, selectedQuery });
  return (
    <>
      <NavList items={buildClientPrimaryNav({ locale, selectedQuery, messagesUnread })} active={entry} label={c.navHome} />
      {utility.length > 0 ? (
        <>
          <p className="client-side-nav-label">{c.navMore}</p>
          <NavList items={utility} active={entry} label={c.navMore} />
        </>
      ) : null}
    </>
  );
}

/** Tab bar of a merged section (Projets, Finances). Renders nothing outside those sections. */
export function ClientSectionTabs({ locale, selectedQuery, active }: { locale: Locale; selectedQuery: string; active?: ClientNavKey }) {
  const tabs = buildClientSectionTabs({ locale, selectedQuery, active });
  if (!tabs.length) return null;
  const current = clientSectionTabFor(active);
  return (
    <nav className="client-section-tabs" aria-label={clientDashboardCopy[locale].navSectionTabs}>
      {tabs.map((tab) => (
        <Link key={tab.key} href={tab.href} aria-current={tab.key === current ? "page" : undefined} data-active={tab.key === current ? "true" : undefined}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
