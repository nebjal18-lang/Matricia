import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { AdminJourneyHelp, normalizeAdminQuery } from "./admin-journey-help";

/** Étape 11 du parcours — facturer, payer, répartir. */
export function AdminStep11Gate({
  locale,
  query = "",
  current,
}: {
  locale: Locale;
  query?: string;
  current: "facturation" | "finance" | "prestataires" | "approbations" | "litiges";
}) {
  const fr = locale === "fr";
  const q = normalizeAdminQuery(query);
  return (
    <AdminJourneyHelp
      locale={locale}
      current={current}
      summary={fr ? "Parcours · étape 11 sur 11 : facturer, payer et suivre" : "المسار · الخطوة 11 من 11: الفوترة والدفع والمتابعة"}
      purpose={fr
        ? "Facturez, payez et répartissez par des opérations enregistrées : aucun solde ne se modifie à la main. Un litige ouvert peut bloquer la clôture."
        : "فوتروا وادفعوا ووزعوا عبر عمليات مسجلة: لا يُعدَّل أي رصيد يدوياً. قد يوقف نزاع مفتوح الإغلاق."}
      links={[
        { id: "facturation", href: `/${locale}/administration/facturation-clients${q}`, label: fr ? "Facturation clients" : "فوترة العملاء" },
        { id: "prestataires", href: `/${locale}/administration/finance/prestataires${q}`, label: fr ? "Prestataires" : "مقدمو الخدمات" },
        { id: "finance", href: `/${locale}/administration/finance${q}`, label: fr ? "Finance" : "المالية" },
        { id: "approbations", href: `/${locale}/administration/approbations-finance${q}`, label: fr ? "Approbations" : "الموافقات" },
        { id: "litiges", href: `/${locale}/administration/litiges${q}`, label: fr ? "Litiges" : "النزاعات" },
      ]}
      actions={[
        { id: "prev", href: `/${locale}/administration/jalons${q}`, label: fr ? "Étape précédente : jalons" : "الخطوة السابقة: المعالم" },
        { id: "journey", href: `/${locale}/administration/parcours${q}`, label: fr ? "Voir tout le parcours" : "عرض المسار كاملاً" },
      ]}
    />
  );
}
