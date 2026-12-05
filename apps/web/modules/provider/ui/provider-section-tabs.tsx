"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { currentProviderTabPath, type ProviderNavKey, type ProviderSectionTab } from "./provider-nav";

/** Second navigation level of the active menu entry (one row of tabs). */
export function ProviderSectionTabs({
  label,
  tabs,
  active,
}: {
  label: string;
  tabs: readonly ProviderSectionTab[];
  active: ProviderNavKey;
}) {
  const pathname = usePathname();
  if (tabs.length < 2) return null;
  const current = currentProviderTabPath(tabs, active, pathname ?? undefined);
  return (
    <nav className="provider-section-tabs" aria-label={label}>
      <ul>
        {tabs.map((tab) => (
          <li key={tab.path}>
            <Link href={tab.href} aria-current={tab.path === current ? "page" : undefined}>
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
