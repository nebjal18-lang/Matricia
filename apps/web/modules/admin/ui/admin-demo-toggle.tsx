import Link from "next/link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { adminDemoToggleQuery } from "@/modules/admin/data/spaces/demo-visibility";

/** Réglage explicite « afficher / masquer les données de démonstration » (décision D3). */
export function AdminDemoToggle({
  locale,
  basePath,
  query,
  revealed,
}: {
  locale: Locale;
  basePath: string;
  query: string;
  revealed: boolean;
}) {
  const fr = locale === "fr";
  const href = `${basePath}${adminDemoToggleQuery(query, !revealed)}`;
  return (
    <p className="mb-3 flex flex-wrap items-center gap-2 text-sm text-[var(--ad-muted)]">
      <span>
        {revealed
          ? fr ? "Données de démonstration affichées." : "بيانات العرض التجريبي معروضة."
          : fr ? "Données de démonstration masquées." : "بيانات العرض التجريبي مخفية."}
      </span>
      <Link className="admin-soft-cta" href={href}>
        {revealed
          ? fr ? "Masquer les données de démonstration" : "إخفاء بيانات العرض التجريبي"
          : fr ? "Afficher les données de démonstration" : "عرض بيانات العرض التجريبي"}
      </Link>
    </p>
  );
}
