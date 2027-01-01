import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { Route } from "lucide-react";
import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { AdminProcessStrip } from "@/modules/shared/shell/admin-process-strip";
import type { AdminFilmContext } from "@/modules/admin/data/spaces/admin-film";

/** Bandeau parcours dans le shell admin existant (sans AdminModuleChrome). */
export function AdminFilmStrip({
  locale,
  film,
  blocker,
  compact = false,
}: {
  locale: Locale;
  film: AdminFilmContext;
  blocker?: string | null;
  /** Sur une fiche, une seule ligne d’action — pas le film 11 étapes ni les pills précédent/suivant. */
  compact?: boolean;
}) {
  if (compact) {
    // Contexte film seulement — le CTA primaire vit dans le dossier (évite le double bouton).
    return (
      <p className="admin-film-compact">
        <strong>{film.title}</strong> <span>{film.why}</span>
        {blocker ? <span className="admin-notice">{blocker}</span> : null}
      </p>
    );
  }

  return (
    <WorkspaceDisclosure Icon={Route} title={film.title} detail={film.why}>
      <div className="mt-3 space-y-3">
      <AdminProcessStrip
        locale={locale}
        title={film.title}
        owner={film.owner}
        nextAction={film.nextAction}
        blocker={blocker}
        steps={film.steps}
      />
      <p className="client-actions">
        {film.prevHref ? (
          <Link href={film.prevHref} className="admin-soft-cta">
            {locale === "ar" ? "الخطوة السابقة" : "Étape précédente"}
          </Link>
        ) : null}
        {film.nextHref ? (
          <Link href={film.nextHref} className="admin-soft-cta">
            {locale === "ar" ? "الخطوة التالية" : "Étape suivante"}
          </Link>
        ) : null}
      </p>
      </div>
    </WorkspaceDisclosure>
  );
}
