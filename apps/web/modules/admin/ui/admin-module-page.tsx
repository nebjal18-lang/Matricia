import type { ReactNode } from "react";
import { sensitivePageContext } from "./sensitive-page-context";
import { type AdminNavKey } from "@/modules/admin/ui/admin-app-shell";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** One admin page: the access check, then its title and its content. The side menu already lists the other pages. */
export async function AdminModulePage({
  locale,
  active,
  path,
  title,
  lead,
  kicker,
  querySuffix,
  actorCurrent,
  parcoursCurrent,
  children,
}: {
  locale: Locale;
  active: AdminNavKey;
  path: string;
  title: string;
  lead?: string;
  kicker?: string;
  querySuffix?: string;
  actorCurrent?: string;
  parcoursCurrent?: string;
  children: ReactNode;
}) {
  const context = await sensitivePageContext({
    locale,
    active,
    path: `${path}${querySuffix ? `?${querySuffix}` : ""}`,
    title,
    lead,
    kicker,
    actorCurrent,
    parcoursCurrent,
  });
  if (context.status === "blocked") return context.view;
  return context.wrap(<>{children}</>);
}
