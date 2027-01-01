import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Réglage explicite « afficher / masquer les données de démonstration » (décision D3). */
export function AdminDemoToggle({
  locale,
  href,
  revealed,
}: {
  locale: Locale;
  /** Même écran, avec l'autre réglage. */
  href: string;
  /** Vrai quand les lignes affichées viennent du catalogue de démonstration. */
  revealed: boolean;
}) {
  const fr = locale === "fr";
  return (
    <p className="mb-3 flex flex-wrap items-center gap-2 text-sm text-[var(--ad-muted)]">
      <span>
        {revealed
          ? fr ? "Données de démonstration affichées." : "بيانات العرض التجريبي معروضة."
          : fr ? "Données réelles affichées." : "البيانات الحقيقية معروضة."}
      </span>
      <Link className="admin-soft-cta" href={href}>
        {revealed
          ? fr ? "Voir les données réelles" : "عرض البيانات الحقيقية"
          : fr ? "Voir la démonstration" : "عرض البيانات التجريبية"}
      </Link>
    </p>
  );
}
