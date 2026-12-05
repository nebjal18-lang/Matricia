import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { AdminJourneyHelp, normalizeAdminQuery } from "./admin-journey-help";

/** Étape 5 du parcours — confirmer clients et prestataires avant le commerce. */
export function AdminStep5Gate({
  locale,
  query = "",
  current,
}: {
  locale: Locale;
  query?: string;
  current: "conformite" | "qualification" | "capacite" | "providers" | "clients" | "entreprises";
}) {
  const fr = locale === "fr";
  const q = normalizeAdminQuery(query);
  return (
    <AdminJourneyHelp
      locale={locale}
      current={current}
      summary={fr ? "Parcours · étape 5 sur 11 : confirmer les clients et prestataires" : "المسار · الخطوة 5 من 11: تأكيد العملاء ومقدمي الخدمات"}
      purpose={fr
        ? "Vérifiez l’identité et les justificatifs. Un client doit être vérifié, et un prestataire qualifié pour le service, avant tout diagnostic ou demande."
        : "تحققوا من الهوية والوثائق. يجب التحقق من العميل وتأهيل مقدم الخدمة للخدمة المعنية قبل أي تشخيص أو طلب."}
      links={[
        { id: "conformite", href: `/${locale}/administration/conformite-clients${q}`, label: fr ? "Conformité clients" : "امتثال العملاء" },
        { id: "providers", href: `/${locale}/administration/providers${q}`, label: fr ? "Prestataires" : "مقدمو الخدمات" },
        { id: "qualification", href: `/${locale}/administration/qualification${q}`, label: fr ? "Qualification" : "التأهيل" },
        { id: "capacite", href: `/${locale}/administration/capacite${q}`, label: fr ? "Capacité" : "القدرة" },
      ]}
      actions={[
        { id: "prev", href: `/${locale}/administration/invitations-reseau${q}`, label: fr ? "Étape précédente : invitations et inscriptions" : "الخطوة السابقة: الدعوات والتسجيل" },
        { id: "next", href: `/${locale}/administration/diagnostics${q}`, label: fr ? "Étape suivante : diagnostics" : "الخطوة التالية: التشخيصات" },
      ]}
    />
  );
}
