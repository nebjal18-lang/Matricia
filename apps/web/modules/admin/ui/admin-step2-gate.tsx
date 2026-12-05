import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { AdminJourneyHelp, normalizeAdminQuery } from "./admin-journey-help";

/** Étape 2 du parcours — valider le franchisé (l'activation reste faite par le candidat). */
export function AdminStep2Gate({
  locale,
  query = "",
  current,
}: {
  locale: Locale;
  query?: string;
  current: "candidatures" | "gouvernance" | "franchises" | "territoires" | "relances";
}) {
  const fr = locale === "fr";
  const q = normalizeAdminQuery(query);
  return (
    <AdminJourneyHelp
      locale={locale}
      current={current}
      summary={fr ? "Parcours · étape 2 sur 11 : valider le franchisé" : "المسار · الخطوة 2 من 11: اعتماد صاحب الامتياز"}
      purpose={fr
        ? "Instruisez la candidature puis validez le mandat (double validation quand elle est exigée). Le candidat active lui-même sa franchise après validation : l’administration ne la crée pas directement."
        : "ادرسوا الترشيح ثم اعتمدوا التفويض (تحقق مزدوج عند اللزوم). يفعّل المترشح امتيازه بنفسه بعد الاعتماد: لا تنشئه الإدارة مباشرة."}
      links={[
        { id: "candidatures", href: `/${locale}/administration/candidatures-franchise${q}`, label: fr ? "Candidatures" : "الترشيحات" },
        { id: "gouvernance", href: `/${locale}/administration/gouvernance${q}`, label: fr ? "Validations" : "الاعتمادات" },
        { id: "franchises", href: `/${locale}/administration/franchises${q}`, label: fr ? "Franchises actives" : "الامتيازات النشطة" },
        { id: "relances", href: `/${locale}/administration/relances-franchise`, label: fr ? "Règles de relance" : "قواعد المتابعة" },
      ]}
      actions={[
        { id: "prev", href: `/${locale}/administration/preparation${q}`, label: fr ? "Étape précédente : préparation" : "الخطوة السابقة: التجهيز" },
        { id: "next", href: `/${locale}/administration/invitations-reseau${q}`, label: fr ? "Étape suivante : invitations réseau" : "الخطوة التالية: دعوات الشبكة" },
      ]}
    />
  );
}
