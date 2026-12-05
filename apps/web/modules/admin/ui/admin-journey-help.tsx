import Link from "next/link";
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
    <details className="admin-journey-help admin-panel mb-4" data-tone="sky">
      <summary className="cursor-pointer text-sm font-semibold">
        <span>{summary}</span>{" "}
        <span className="font-normal text-[var(--ad-muted)]">{fr ? "— afficher l’aide" : "— عرض المساعدة"}</span>
      </summary>
      <div className="mt-3 space-y-3">
        <p className="text-sm">{purpose}</p>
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
          <ul className="client-actions flex flex-wrap gap-2">
            {actions.map((action) => (
              <li key={action.id}>
                <Link href={action.href} className="admin-soft-cta">
                  {action.label}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </details>
  );
}

export function normalizeAdminQuery(query: string): string {
  return query.startsWith("?") || query === "" ? query : `?${query}`;
}
