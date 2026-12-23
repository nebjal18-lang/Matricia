import type { Metadata } from "next";
import { isLocale, type Locale } from "@/modules/shared/lib/i18n/locale";
import type { PageTitleCopy } from "@/modules/shared/lib/seo/page-title";

/** Browser-tab titles of the franchise space, by route segment (the layout adds « | Matricia »). */
const SECTION_TITLES: Record<string, PageTitleCopy> = {
  accueil: { fr: "Accueil", ar: "الرئيسية" },
  actions: { fr: "À traiter", ar: "للمعالجة" },
  activite: { fr: "Activité récente", ar: "النشاط الأخير" },
  bibliotheque: { fr: "Ma bibliothèque", ar: "مكتبتي" },
  besoin: { fr: "Questions de besoin", ar: "أسئلة الحاجة" },
  candidature: { fr: "Candidature franchise", ar: "طلب الامتياز" },
  clients: { fr: "Clients", ar: "العملاء" },
  demandes: { fr: "Demandes", ar: "الطلبات" },
  digest: { fr: "Synthèse des relances", ar: "ملخص المتابعات" },
  documents: { fr: "Documents", ar: "الوثائق" },
  finance: { fr: "Finance", ar: "المالية" },
  fournisseurs: { fr: "Réseau de professionnels", ar: "شبكة المهنيين" },
  gouvernance: { fr: "Gouvernance", ar: "الحوكمة" },
  invitations: { fr: "Invitation", ar: "دعوة" },
  marketing: { fr: "Marketing", ar: "التسويق" },
  messages: { fr: "Messages", ar: "الرسائل" },
  notifications: { fr: "Notifications", ar: "الإشعارات" },
  performance: { fr: "Performance", ar: "الأداء" },
  perimetre: { fr: "Mon mandat", ar: "تفويضي" },
  qualite: { fr: "Qualité", ar: "الجودة" },
  questionnaires: { fr: "Questionnaires", ar: "الاستبيانات" },
  questions: { fr: "Questions", ar: "الأسئلة" },
  recherche: { fr: "Recherche", ar: "البحث" },
  regles: { fr: "Règles", ar: "القواعد" },
  relances: { fr: "Relances", ar: "المتابعات" },
  reseau: { fr: "Réseau", ar: "الشبكة" },
  services: { fr: "Services", ar: "الخدمات" },
  validations: { fr: "Mes soumissions", ar: "طلباتي المقدمة" },
};

/** Second segments that change what the page is, not just which list it filters. */
const SUBPAGE_TITLES: Record<string, PageTitleCopy> = {
  "clients/inviter": { fr: "Inviter un client", ar: "دعوة عميل" },
  "fournisseurs/inviter": { fr: "Inviter un professionnel", ar: "دعوة مهني" },
  "fournisseurs/contrats": { fr: "Contrat de sous-traitance", ar: "عقد المناولة" },
  "documents/renouvellements": { fr: "Renouvellements", ar: "التجديدات" },
  "finance/releves": { fr: "Relevé de période", ar: "كشف الفترة" },
  "questionnaires/nouveau": { fr: "Nouveau questionnaire", ar: "استبيان جديد" },
  "services/nouveau": { fr: "Nouveau service", ar: "خدمة جديدة" },
  "regles/nouvelle": { fr: "Nouvelle règle", ar: "قاعدة جديدة" },
};

const SPACE: PageTitleCopy = { fr: "Espace franchisé", ar: "فضاء الامتياز" };

export function franchiseRouteTitle(segments: readonly string[], locale: Locale): string {
  const [head, second] = segments;
  const copy = (head && second ? SUBPAGE_TITLES[`${head}/${second}`] : undefined) ?? (head ? SECTION_TITLES[head] : undefined) ?? SPACE;
  return copy[locale];
}

/**
 * generateMetadata for a franchise page. Static pages name their path; the catch-all page passes its slug.
 * Dynamic segments (an item id) keep the section title: the item name would need a data fetch here.
 */
export function franchiseRouteMetadata(path?: string) {
  return async function generateMetadata({ params }: { params: Promise<{ locale: string; slug?: string[] }> }): Promise<Metadata> {
    const resolved = await params;
    const locale: Locale = isLocale(resolved.locale) ? resolved.locale : "fr";
    const segments = path ? path.split("/") : (resolved.slug ?? []);
    return { title: franchiseRouteTitle(segments, locale) };
  };
}
