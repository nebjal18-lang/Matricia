import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Navigation centrale admin alignée sur le Gold Master V4 §22.1 :
 * Vue générale, Entreprises, Business, Abonnements, Achats groupés, Finance, Administration.
 */
export type AdminSectionKey =
  | "overview"
  | "companies"
  | "business"
  | "subscriptions"
  | "volume"
  | "finance"
  | "administration";

export type AdminSectionLink = { id: string; href: string; label: string };

export type AdminSection = {
  key: AdminSectionKey;
  label: string;
  href: string;
  links: AdminSectionLink[];
};

/** Clés historiques passées par les pages (`active=`) → rubrique §22.1. */
export type AdminLegacyNavKey = "home" | "actors" | "parcours" | "catalog" | "finance" | "pilot" | "settings";

const LEGACY_TO_SECTION: Record<AdminLegacyNavKey, AdminSectionKey> = {
  home: "overview",
  actors: "companies",
  parcours: "business",
  catalog: "business",
  finance: "finance",
  pilot: "administration",
  settings: "administration",
};

/** Rubrique déduite du chemin (plus précis que la clé historique quand il est connu). */
const PATH_TO_SECTION: Array<[RegExp, AdminSectionKey]> = [
  [/^(command-center|operations|preparation)(\/|$)/, "overview"],
  [/^(finance\/(abonnements|offres|credits)|avantages|incitations)(\/|$)/, "subscriptions"],
  [/^achats-groupes(\/|$)/, "volume"],
  [/^(finance|facturation-clients|approbations-finance|fiscalite-maroc|classification-fiscale|statuts-tva|politiques-contrats)(\/|$)/, "finance"],
  [/^(catalogue|questionnaires|diagnostics|demandes|matching|devis|contrats|avenants|missions|jalons|documents|messagerie|litiges|parcours)(\/|$)/, "business"],
  [/^(entreprises|clients|providers|conformite-clients|revues-capacites|qualification|capacite|franchises|territoires|gouvernance|candidatures-franchise|gouvernance-franchise|relances-franchise|invitations-reseau|fusion-organisations|acteurs)(\/|$)/, "companies"],
  [/^(audit|utilisateurs|notifications|signatures|configuration|confidentialite|anti-abus|clonage|marketing-autopilot|export|support|assistance)(\/|$)/, "administration"],
];

export function resolveAdminSection(active: string, path?: string): AdminSectionKey {
  if (path) {
    const clean = path.replace(/^\/+/, "").split("?")[0] ?? "";
    for (const [pattern, key] of PATH_TO_SECTION) {
      if (pattern.test(clean)) return key;
    }
  }
  return LEGACY_TO_SECTION[active as AdminLegacyNavKey] ?? "overview";
}

function withParam(path: string, query: string, key: string, value: string) {
  const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  params.set(key, value);
  return `${path}?${params.toString()}`;
}

export function buildAdminSections(locale: Locale, q: string): AdminSection[] {
  const fr = locale !== "ar";
  const a = `/${locale}/administration`;
  const t = (frText: string, arText: string) => (fr ? frText : arText);
  const link = (id: string, path: string, frText: string, arText: string): AdminSectionLink => ({
    id,
    href: `${a}/${path}${q}`,
    label: t(frText, arText),
  });
  const sessionsHref = `/${locale}/securite/sessions${q}${q.includes("?") ? "&" : "?"}workspace=administration`;

  return [
    {
      key: "overview",
      label: t("Vue générale", "نظرة عامة"),
      href: `${a}/command-center${q}`,
      links: [
        link("today", "command-center", "À traiter aujourd’hui", "للمعالجة اليوم"),
        { id: "exceptions", href: withParam(`${a}/command-center`, q, "type", "exceptions"), label: t("Exceptions", "الاستثناءات") },
        { id: "risk-flags", href: withParam(`${a}/command-center`, q, "type", "signalements"), label: t("Signalements d’abus", "إشارات إساءة الاستخدام") },
        link("operations", "operations", "Opérations", "العمليات"),
        link("launch", "preparation", "Prêt à lancer ?", "جاهز للإطلاق؟"),
      ],
    },
    {
      key: "companies",
      label: t("Entreprises", "المؤسسات"),
      href: `${a}/entreprises${q}`,
      links: [
        link("orgs", "entreprises", "Toutes les organisations", "كل المؤسسات"),
        link("clients", "clients", "Clients", "العملاء"),
        link("compliance", "conformite-clients", "Conformité clients", "امتثال العملاء"),
        link("providers", "providers", "Sous-traitants", "المقاولون من الباطن"),
        link("qualification", "qualification", "Qualification sous-traitants", "تأهيل المقاولين"),
        link("capability-reviews", "revues-capacites", "Revues de capacités", "مراجعات القدرات"),
        link("franchises", "franchises", "Franchisés", "أصحاب الامتياز"),
        link("franchise-applications", "candidatures-franchise", "Candidatures franchise", "ترشيحات الامتياز"),
        link("franchise-governance", "gouvernance-franchise", "Gouvernance franchise", "حوكمة الامتياز"),
        link("network-invitations", "invitations-reseau", "Invitations réseau", "دعوات الشبكة"),
        link("merge", "fusion-organisations", "Fusion des doublons", "دمج المكررات"),
      ],
    },
    {
      key: "business",
      label: t("Business", "الأعمال"),
      href: `${a}/catalogue${q}`,
      links: [
        link("libraries", "catalogue", "Bibliothèques", "المكتبات"),
        link("questionnaires", "catalogue/questionnaires/revues", "Questionnaires", "الاستبيانات"),
        link("prediagnostic", "catalogue/prediagnostic", "Prédiagnostic", "التقييم الأولي"),
        link("diagnostics", "diagnostics", "Diagnostics", "التشخيصات"),
        link("demandes", "demandes", "Demandes", "الطلبات"),
        link("matching", "matching", "Mise en relation", "الربط"),
        link("devis", "devis", "Devis", "العروض"),
        link("contrats", "contrats", "Contrats", "العقود"),
        link("missions", "missions", "Missions", "المهام"),
        link("litiges", "litiges", "Litiges", "النزاعات"),
      ],
    },
    {
      key: "subscriptions",
      label: t("Abonnements", "الاشتراكات"),
      href: `${a}/finance/abonnements${q}`,
      links: [
        link("plans", "finance/abonnements", "Plans", "الخطط"),
        link("benefits", "avantages/regles", "Avantages", "المزايا"),
        link("boxes", "finance/offres", "Boxes", "الصناديق"),
        link("credits", "finance/credits", "Crédits", "الأرصدة"),
        link("promotions", "incitations", "Promotions", "العروض الترويجية"),
        link("consumption", "avantages/livraisons", "Consommations", "الاستهلاكات"),
      ],
    },
    {
      key: "volume",
      label: t("Achats groupés", "المشتريات المجمّعة"),
      href: `${a}/achats-groupes${q}`,
      links: [],
    },
    {
      key: "finance",
      label: t("Finance", "المالية"),
      href: `${a}/finance${q}`,
      links: [
        link("finance-today", "finance", "Finance du jour", "مالية اليوم"),
        link("client-billing", "facturation-clients", "Factures clients", "فواتير العملاء"),
        link("provider-billing", "finance/prestataires", "Paiements sous-traitants", "مدفوعات المقاولين"),
        link("approvals", "approbations-finance", "Approbations", "المصادقات"),
        link("commissions", "politiques-contrats", "Commissions", "العمولات"),
        link("rewards", "finance/recompenses", "Récompenses", "المكافآت"),
        link("credit-notes", "finance/avoirs", "Avoirs", "الإشعارات الدائنة"),
        { id: "overdue", href: `${a}/finance${q}#cloture`, label: t("Impayés et clôture", "المتأخرات والإقفال") },
        { id: "pnl", href: `${a}/finance${q}#pnl`, label: t("P&L bibliothèques", "أرباح وخسائر المكتبات") },
        link("costs", "finance/rapprochements-couts", "Rapprochement des coûts", "مطابقة التكاليف"),
        link("tax", "fiscalite-maroc", "Fiscalité Maroc", "الضرائب بالمغرب"),
        link("tax-classification", "classification-fiscale", "Classification fiscale", "التصنيف الضريبي"),
        link("vat-status", "statuts-tva", "Statuts TVA", "وضعيات الضريبة"),
      ],
    },
    {
      key: "administration",
      label: t("Administration", "الإدارة"),
      href: `${a}/utilisateurs${q}`,
      links: [
        link("users", "utilisateurs", "Utilisateurs", "المستخدمون"),
        link("permissions", "utilisateurs/acces", "Permissions", "الصلاحيات"),
        link("notifications", "notifications/modeles", "Notifications", "الإشعارات"),
        link("signatures", "signatures", "Signatures", "التوقيعات"),
        link("configuration", "configuration", "Configuration", "التكوين"),
        link("privacy", "confidentialite", "Confidentialité", "الخصوصية"),
        link("audit", "audit", "Journal d’audit", "سجل التدقيق"),
        link("anti-abuse", "anti-abus", "Règles anti-abus", "قواعد مكافحة الإساءة"),
        { id: "sessions", href: sessionsHref, label: t("Sessions", "الجلسات") },
        link("clone", "clonage", "Outils experts : clonage", "أدوات الخبراء: الاستنساخ"),
        link("marketing", "marketing-autopilot", "Outils experts : marketing", "أدوات الخبراء: التسويق"),
        link("analytics", "questionnaires/analytique", "Outils experts : analyses", "أدوات الخبراء: التحليلات"),
      ],
    },
  ];
}
