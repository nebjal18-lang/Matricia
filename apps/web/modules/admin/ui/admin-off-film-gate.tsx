import Link from "next/link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Context bar for pages outside the 1→11 business journey: it states what the page
 * is for and links back to the journey, with the same compact look as the journey bar.
 */
export function AdminOffFilmGate({
  locale,
  query = "",
  role,
}: {
  locale: Locale;
  query?: string;
  role: string;
}) {
  const fr = locale === "fr";
  const purpose = role.charAt(0).toLocaleUpperCase(fr ? "fr" : "ar") + role.slice(1);
  return (
    <aside className="admin-film-compact mb-4" aria-label={fr ? "Rôle de cette page" : "دور هذه الصفحة"}>
      <div className="admin-film-compact__body">
        <p className="admin-film-compact__title">{fr ? "Rôle de cette page" : "دور هذه الصفحة"}</p>
        <p className="admin-film-compact__why">
          {fr
            ? `${purpose}. Cette page complète le parcours métier sans remplacer l’une de ses étapes.`
            : `${purpose}. تكمّل هذه الصفحة مسار العمل دون أن تحل محل أي من خطواته.`}
        </p>
      </div>
      <Link href={`/${locale}/administration/parcours${query}`} className="admin-soft-cta">
        {fr ? "Voir le parcours métier" : "عرض مسار العمل"}
      </Link>
    </aside>
  );
}
