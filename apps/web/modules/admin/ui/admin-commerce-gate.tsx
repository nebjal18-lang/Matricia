import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { AdminJourneyHelp, normalizeAdminQuery } from "./admin-journey-help";

const COMMERCE_STEP: Record<"diagnostics" | "demandes" | "matching" | "devis" | "contrats" | "missions", number> = {
  diagnostics: 6,
  demandes: 6,
  matching: 7,
  devis: 8,
  contrats: 9,
  missions: 10,
};

/** Étapes 6 à 10 du parcours — supervision du commerce après confirmation. */
export function AdminCommerceGate({
  locale,
  query = "",
  current,
}: {
  locale: Locale;
  query?: string;
  current: "diagnostics" | "demandes" | "matching" | "devis" | "contrats" | "missions";
}) {
  const fr = locale === "fr";
  const q = normalizeAdminQuery(query);
  const step = COMMERCE_STEP[current];
  return (
    <AdminJourneyHelp
      locale={locale}
      summary={fr ? `Étape ${step} du parcours : supervision du commerce` : `الخطوة ${step} من المسار: الإشراف على التجارة`}
      purpose={fr
        ? "Vous supervisez : le client exprime son besoin, le prestataire répond. Si un client ou un prestataire n’est pas encore confirmé, renvoyez le dossier vers la conformité ou la qualification."
        : "أنتم تشرفون: يعبّر العميل عن حاجته ويرد مقدم الخدمة. إن لم يُؤكَّد العميل أو مقدم الخدمة بعد، أعيدوا الملف إلى الامتثال أو التأهيل."}
      actions={[
        { id: "conformite", href: `/${locale}/administration/conformite-clients${q}`, label: fr ? "Vérifier la conformité client" : "التحقق من امتثال العميل" },
        { id: "qualification", href: `/${locale}/administration/qualification${q}`, label: fr ? "Vérifier la qualification" : "التحقق من التأهيل" },
      ]}
    />
  );
}
