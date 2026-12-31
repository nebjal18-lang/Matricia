"use client";

import { useSyncExternalStore } from "react";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import { adminPathOf,type AdminSectionLink } from "@/modules/admin/ui/admin-sections";

const EVENTS = ["hashchange", "popstate", "matricia:hashchange"] as const;
const subscribe = (notify: () => void) => {
  for (const name of EVENTS) window.addEventListener(name, notify);
  return () => {
    for (const name of EVENTS) window.removeEventListener(name, notify);
  };
};
const readHash = () => window.location.hash;
const noHash = () => "";

/** One entry is lit at a time. The server knows the page; only the browser knows the section of that page. */
export function AdminSideLinks({ links, currentId, currentPath }: { links: AdminSectionLink[]; currentId: string | null; currentPath: string }) {
  const hash = useSyncExternalStore(subscribe, readHash, noHash);
  const section = hash ? links.find((link) => link.href.endsWith(hash) && adminPathOf(link.href) === currentPath) : undefined;
  const lit = section?.id ?? currentId;
  return links.map((link) => (
    <HashAwareLink key={link.id} href={link.href} data-current={link.id === lit ? "true" : undefined} aria-current={link.id === lit ? "page" : undefined}>
      {link.label}
    </HashAwareLink>
  ));
}
