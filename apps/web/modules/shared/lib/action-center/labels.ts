import type { Locale } from "@/modules/shared/lib/i18n/locale";

type Label = readonly [string, string];
const requests: Record<string, Label> = {
  ASSIGN_CASE: ["Confier un dossier", "إسناد ملف"],
  CHANGE_CONFIGURATION: ["Modifier un réglage", "تعديل إعداد"],
  GRANT_SUPPORT_ACCESS: ["Accorder un accès à l’assistance", "منح وصول للدعم"],
  RESTRICT_ENTITY: ["Limiter une entreprise", "تقييد مؤسسة"],
  SUSPEND_ENTITY: ["Suspendre une entreprise", "تعليق مؤسسة"],
  MANUAL_EXCEPTION: ["Traiter une exception", "معالجة استثناء"],
  AUTHORIZE_PRODUCTION_CHANGE: ["Autoriser un changement sur le site public", "ترخيص تغيير على الموقع"],
};
const resources: Record<string, Label> = {
  franchise_governance_signal_review: ["Signal de franchise", "إشارة امتياز"],
  franchise_control_plan_owner: ["Plan de contrôle de franchise", "خطة مراقبة امتياز"],
  franchise_performance: ["Résultats de franchise", "أداء امتياز"],
  client_assistance_request: ["Demande d’assistance", "طلب مساعدة"],
  client_compliance: ["Dossier de conformité client", "ملف مطابقة عميل"],
  organization: ["Entreprise", "مؤسسة"],
  payment: ["Paiement", "دفعة"],
  provider_document: ["Document de sous-traitant", "وثيقة مقاول"],
  provider_document_version: ["Document de sous-traitant", "وثيقة مقاول"],
  questionnaire: ["Questionnaire", "استبيان"],
  mission: ["Mission", "مهمة"],
  service_request: ["Demande client", "طلب عميل"],
  billing_exception: ["Exception de facturation", "استثناء فوترة"],
  inventory_pool: ["Offre groupée", "عرض جماعي"],
  catalog_service_version: ["Service du catalogue", "خدمة في الدليل"],
  dispute_case: ["Litige", "نزاع"],
};

/** People read what is asked and on what, never the stored code. An unknown code stays a plain « Dossier ». */
export function requestTypeLabel(code: string, locale: Locale): string {
  return (requests[code] ?? ["Demande à approuver", "طلب للموافقة"])[locale === "ar" ? 1 : 0];
}

export function resourceTypeLabel(code: string, locale: Locale): string {
  return (resources[code.toLowerCase()] ?? ["Dossier", "ملف"])[locale === "ar" ? 1 : 0];
}
