import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { AdminJourneyHelp } from "./admin-journey-help";

/** Pages de support hors parcours commercial : rôle de la page dans un panneau repliable unique. */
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
  return (
    <AdminJourneyHelp
      locale={locale}
      summary={fr ? "À quoi sert cette page ?" : "ما دور هذه الصفحة؟"}
      purpose={fr
        ? `${role}. Cette page soutient la plateforme ; elle ne fait pas partie des 11 étapes du parcours commercial.`
        : `${role}. تدعم هذه الصفحة المنصة ولا تدخل ضمن الخطوات الإحدى عشرة للمسار التجاري.`}
      actions={[{ id: "journey", href: `/${locale}/administration/parcours${query}`, label: fr ? "Voir le parcours commercial" : "عرض المسار التجاري" }]}
    />
  );
}
