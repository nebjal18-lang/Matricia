import Link from "@/modules/shared/ui/intent-link";
import { Compass } from "lucide-react";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type AdminJourneyLink = { id: string; href: string; label: string };

/**
 * Aide « parcours métier » unique de l'administration : un seul panneau repliable,
 * fermé par défaut, pour ne pas répéter le même texte en tête de chaque page.
 */
export function AdminJourneyHelp({
  locale,
  summary,
  purpose,
  links = [],
  current,
  actions = [],
}: {
  locale: Locale;
  summary: string;
  purpose: string;
  links?: AdminJourneyLink[];
  current?: string;
  actions?: AdminJourneyLink[];
}) {
  const fr = locale === "fr";
  return (
    <WorkspaceDisclosure Icon={Compass} title={summary} detail={purpose}>
      {links.length > 0 ? (
        <nav className="client-tabs" aria-label={fr ? "Pages de cette étape" : "صفحات هذه الخطوة"}>
          {links.map((link) => (
            <Link key={link.id} href={link.href} aria-current={link.id === current ? "page" : undefined}>
              {link.label}
            </Link>
          ))}
        </nav>
      ) : null}
      {actions.length > 0 ? (
        <div className="ws-actions">
          {actions.map((action) => (
            <Link key={action.id} href={action.href} className="admin-soft-cta">
              {action.label}
            </Link>
          ))}
        </div>
      ) : null}
    </WorkspaceDisclosure>
  );
}

export function normalizeAdminQuery(query: string): string {
  return query.startsWith("?") || query === "" ? query : `?${query}`;
}
