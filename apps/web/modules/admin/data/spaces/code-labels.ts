import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerDocumentLabel } from "@/modules/shared/lib/provider-documents/label";

/** Codes met in the admin lists that have no dedicated status label. */
const CODE_LABELS: Record<string, [string, string]> = {
  MEDIATION_REVIEW: ["Médiation en cours", "وساطة جارية"],
  WARNING_LEVEL_1: ["Avertissement de niveau 1", "إنذار من المستوى 1"],
  WARNING_LEVEL_2: ["Avertissement de niveau 2", "إنذار من المستوى 2"],
  CORRECTION_REQUIRED: ["Correction demandée", "تصحيح مطلوب"],
  DELIVERY_DELAY: ["Retard de livraison", "تأخر التسليم"],
  MISSED_MILESTONE: ["Jalon manqué", "مرحلة فائتة"],
  PAYMENT_DELAY: ["Retard de paiement", "تأخر الأداء"],
  SCOPE_CHANGE: ["Changement de périmètre", "تغيير النطاق"],
  DELIVERABLE_QUALITY: ["Qualité du livrable", "جودة التسليم"],
  CAPACITY_INSUFFICIENT: ["Capacité insuffisante", "قدرة غير كافية"],
  PROFILE_INCOMPLETE: ["Profil incomplet", "ملف غير مكتمل"],
  PROFILE_STARTED: ["Profil commencé", "بدأ الملف"],
  BILLING_EXCEPTION: ["Exception de facturation", "استثناء في الفوترة"],
  IDENTITY_PENDING: ["Identité en attente", "الهوية معلّقة"],
  IDENTITY_VERIFIED: ["Identité vérifiée", "الهوية متحققة"],
  FULFILLED: ["Traitée", "منجزة"],
  REFERRAL_VERIFIED: ["Parrainage vérifié", "إحالة متحقق منها"],
  FIRST_MISSION_PAID: ["Première mission payée", "أول مهمة مدفوعة"],
  QUOTE_SUBMITTED: ["Devis envoyé", "عرض مُرسل"],
  MISSION_MILESTONE: ["Jalon de mission", "مرحلة مهمة"],
  LOW_STOCK: ["Stock bas", "مخزون منخفض"],
  LOGIN_BURST: ["Connexions répétées", "محاولات دخول متكررة"],
  INVITE_FLOOD: ["Envoi massif d’invitations", "إرسال مكثف للدعوات"],
  QUOTE_SPAM: ["Devis en série", "عروض متكررة"],
  DOC_TAMPER: ["Document modifié", "وثيقة معدّلة"],
  ACCOUNT: ["Compte", "حساب"],
  VISUAL_LEGAL: ["Document juridique", "وثيقة قانونية"],
  IDENTITY_LEGAL: ["Registre de commerce", "السجل التجاري"],
  IDENTITY_FISCAL: ["Attestation de régularité fiscale", "شهادة الوضعية الجبائية"],
  IDENTITY_INSURANCE: ["Assurance professionnelle", "التأمين المهني"],
  CA_ANNUEL: ["Chiffre d’affaires annuel", "رقم المعاملات السنوي"],
  CA_ANNUAL: ["Chiffre d’affaires annuel", "رقم المعاملات السنوي"],
  KYC_CLIENT: ["Conformité client", "امتثال العميل"],
  KYC_PROVIDER: ["Conformité prestataire", "امتثال مقدّم الخدمة"],
  CAPACITE_ST: ["Capacité du sous-traitant", "قدرة المقاول من الباطن"],
  COFFRE: ["Coffre", "الخزينة"],
  RC: ["Registre de commerce", "السجل التجاري"],
  RESTREINT: ["Restreint", "مقيّد"],
  RESTRICTED: ["Restreint", "مقيّد"],
  CONFIDENTIAL: ["Confidentiel", "سري"],
  CONFIDENTIEL: ["Confidentiel", "سري"],
  DIAGNOSTIC: ["Diagnostic", "تشخيص"],
  DIRECT: ["Demande directe", "طلب مباشر"],
  CONFORM: ["Conforme", "مطابق"],
  CONFORME: ["Conforme", "مطابق"],
  A_VERIFIER: ["À vérifier", "للتحقق"],
  SELECTED: ["Retenu", "مختار"],
  SHORTLISTED: ["Présélectionné", "مرشح"],
  CONSULTING: ["En consultation", "قيد الاستشارة"],
  EXCLUDED: ["Écarté", "مستبعد"],
  ELIGIBLE: ["Éligible", "مؤهل"],
  INCOMPLETE: ["Incomplet", "غير مكتمل"],
  RC_PRO: ["Assurance RC Pro", "تأمين المسؤولية المهنية"],
  DECIDED: ["Décidé", "تم البت"],
  COMPLIANT: ["Livraison conforme", "التسليم مطابق"],
  MINOR_CORRECTION: ["Correction mineure", "تصحيح طفيف"],
  OUT_OF_SCOPE: ["Hors périmètre", "خارج النطاق"],
  CLIENT_ABUSE: ["Demande abusive du client", "طلب تعسفي من العميل"],
  MUTUAL_AGREEMENT: ["Accord entre les parties", "اتفاق بين الطرفين"],
  NON_COMPLIANT_CONFIRMED: ["Non-conformité confirmée", "عدم المطابقة مؤكد"],
  IN_APP: ["Dans l’application", "داخل التطبيق"],
  EMAIL: ["E-mail", "البريد الإلكتروني"],
  COMMERCE: ["Commerce", "التجارة"],
  OPERATIONS: ["Opérations", "العمليات"],
  SIGNED: ["Signé", "موقّع"],
  LOCKED: ["Fermé", "مغلق"],
  DELIVERED: ["Remis", "تم التسليم"],
  DOCUMENTS_REQUIRED: ["Pièces à fournir", "وثائق مطلوبة"],
  PROFILE_IN_PROGRESS: ["Profil en cours", "الملف قيد الإعداد"],
  LEGAL: ["Document juridique", "وثيقة قانونية"],
  WATCH: ["à surveiller", "للمتابعة"],
  DISMISS: ["À écarter", "للاستبعاد"],
  REGISTRATION: ["Immatriculation", "التسجيل"],
  REGISTRATION_DOCUMENT: ["Document d’immatriculation", "وثيقة التسجيل"],
  REPRESENTATIVE_AUTHORITY: ["Pouvoir du représentant", "تفويض الممثل"],
  TAX_DOCUMENT: ["Document fiscal", "وثيقة ضريبية"],
  BOX_PLATFORM_MARGIN_BPS: ["Marge de la plateforme sur les offres", "هامش المنصة على العروض"],
};

/**
 * A row title comes from the database with a code inside: « Atlas · IDENTITY_LEGAL », « Delivery Delay ».
 * Each part that is a known code is read as words, the names stay as they are.
 */
export function readableRowTitle(title: string, locale: Locale): string {
  const parts = title.split(" · ");
  return parts.map((part) => {
    const code = part.trim();
    const known = knownCodeLabel(/^[A-Z][a-z]+(?: [A-Z][a-z]+)+$/u.test(code) ? code.toUpperCase().replaceAll(" ", "_") : code, locale);
    if (known) return known;
    // A code alone in its cell is a status: its own label reads it, not the names of documents.
    return parts.length > 1 && /^[A-Z0-9]+(?:_[A-Z0-9]+)+$/u.test(code) ? providerDocumentLabel(code, locale) : part;
  }).join(" · ");
}

export function knownCodeLabel(code: string, locale: Locale): string | null {
  return CODE_LABELS[code]?.[locale === "ar" ? 1 : 0] ?? null;
}
