"use client";

import Link from "@/modules/shared/ui/intent-link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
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
  const navRef = useRef<HTMLElement>(null);
  const current = currentProviderTabPath(tabs, active, pathname ?? undefined);
  // On a phone the row scrolls sideways: bring the current tab into view without moving the page.
  useEffect(() => {
    const nav = navRef.current;
    const link = nav?.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!nav || !link) return;
    const row = nav.getBoundingClientRect();
    const tab = link.getBoundingClientRect();
    nav.scrollLeft += tab.left + tab.width / 2 - (row.left + row.width / 2);
  }, [current]);
  if (tabs.length < 2) return null;
  return (
    <nav ref={navRef} className="provider-section-tabs" aria-label={label}>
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
