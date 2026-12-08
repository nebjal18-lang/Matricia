import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Libellés FR et AR des codes de capacité demandés (revues de capacités). */
export const CAPABILITY_LABELS: Readonly<Record<string, { fr: string; ar: string }>> = {
  seeUsers: { fr: "Voir les utilisateurs", ar: "عرض المستخدمين" },
  createUsers: { fr: "Créer des utilisateurs", ar: "إنشاء مستخدمين" },
  editUsers: { fr: "Modifier les utilisateurs", ar: "تعديل المستخدمين" },
  manageRoles: { fr: "Gérer les rôles et accès", ar: "إدارة الأدوار والوصول" },
  sendInvites: { fr: "Envoyer des invitations", ar: "إرسال الدعوات" },
  seeOrgs: { fr: "Voir les organisations", ar: "عرض المؤسسات" },
  editOrgs: { fr: "Modifier les informations des organisations", ar: "تعديل معلومات المؤسسات" },
  manageMandates: { fr: "Gérer les mandats", ar: "إدارة التفويضات" },
  manageTerritories: { fr: "Gérer les territoires", ar: "إدارة الأقاليم" },
  accessDocs: { fr: "Accéder aux documents", ar: "الوصول إلى الوثائق" },
  readData: { fr: "Lire les données", ar: "قراءة البيانات" },
  exportData: { fr: "Exporter les données", ar: "تصدير البيانات" },
  sensitiveData: { fr: "Accéder aux données sensibles", ar: "الوصول إلى البيانات الحساسة" },
  financeData: { fr: "Accéder aux données financières", ar: "الوصول إلى البيانات المالية" },
  complianceData: { fr: "Accéder aux données de conformité", ar: "الوصول إلى بيانات الامتثال" },
  settings: { fr: "Gérer les paramètres", ar: "إدارة الإعدادات" },
  security: { fr: "Gérer la sécurité", ar: "إدارة الأمان" },
  auditLogs: { fr: "Consulter les journaux d’audit", ar: "الاطلاع على سجلات التدقيق" },
  integrations: { fr: "Gérer les intégrations", ar: "إدارة التكاملات" },
  catalog: { fr: "Gérer le catalogue", ar: "إدارة الكتالوج" },
  rules: { fr: "Gérer les règles", ar: "إدارة القواعد" },
  validateJourneys: { fr: "Valider les parcours", ar: "اعتماد المسارات" },
  providers: { fr: "Gérer les prestataires", ar: "إدارة مقدمي الخدمات" },
  api: { fr: "Accès à l’API", ar: "الوصول إلى واجهة البرمجة" },
  webhooks: { fr: "Gérer les webhooks", ar: "إدارة روابط الويب" },
  readOnly: { fr: "Lecture seule", ar: "قراءة فقط" },
  support: { fr: "Accéder au support", ar: "الوصول إلى الدعم" },
};

/** Libellé lisible d’un code de capacité ; un code inconnu reste affiché tel quel, sans jargon. */
export function capabilityCodeLabel(code: string, locale: Locale): string {
  const entry = CAPABILITY_LABELS[code];
  if (!entry) return code;
  return locale === "ar" ? entry.ar : entry.fr;
}
