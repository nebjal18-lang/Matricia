import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { AdminJourneyHelp, normalizeAdminQuery } from "./admin-journey-help";

/** Étape 1 du parcours — préparer la plateforme avant les candidatures franchise. */
export function AdminStep1Gate({
  locale,
  query = "",
  current,
}: {
  locale: Locale;
  query?: string;
  current: "preparation" | "configuration" | "catalogue" | "publications" | "revues" | "validation" | "calendrier" | "territoires" | "fiscalite" | "clonage";
}) {
  const fr = locale === "fr";
  const q = normalizeAdminQuery(query);
  return (
    <AdminJourneyHelp
      locale={locale}
      current={current}
      summary={fr ? "Parcours · étape 1 sur 11 : préparer la plateforme" : "المسار · الخطوة 1 من 11: تجهيز المنصة"}
      purpose={fr
        ? "Publiez le catalogue, les règles et les contrats types. Les clients et prestataires ne peuvent rien commander tant que le catalogue n’est pas publié."
        : "انشروا الدليل والقواعد والعقود النموذجية. لا يمكن للعملاء ومقدمي الخدمات الطلب ما دام الدليل غير منشور."}
      links={[
        { id: "preparation", href: `/${locale}/administration/preparation`, label: fr ? "Préparation" : "التحضير" },
        { id: "configuration", href: `/${locale}/administration/configuration`, label: fr ? "Configuration" : "التكوين" },
        { id: "catalogue", href: `/${locale}/administration/catalogue${q}`, label: fr ? "Catalogue" : "الدليل" },
        { id: "publications", href: `/${locale}/administration/catalogue/publications${q}`, label: fr ? "Publications" : "المنشورات" },
        { id: "territoires", href: `/${locale}/administration/territoires${q}`, label: fr ? "Territoires" : "الأقاليم" },
      ]}
      actions={[
        { id: "next", href: `/${locale}/administration/candidatures-franchise${q}`, label: fr ? "Étape suivante : candidatures franchise" : "الخطوة التالية: ترشيحات الامتياز" },
        { id: "journey", href: `/${locale}/administration/parcours${q}`, label: fr ? "Voir tout le parcours" : "عرض المسار كاملاً" },
      ]}
    />
  );
}
