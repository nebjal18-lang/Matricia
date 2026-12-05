import type { Locale } from "@/modules/shared/lib/i18n/locale";

type Pair = readonly [fr: string, ar: string];
const pick = (pair: Pair, locale: Locale) => (locale === "ar" ? pair[1] : pair[0]);

const NOTIFICATION_TEMPLATES: Record<string, Pair> = {
  CLIENT_CREDIT_EXPIRING: ["Crédits client bientôt expirés", "قرب انتهاء أرصدة العميل"],
  CLIENT_PROVIDER_RECEIPT: ["Reçu du prestataire envoyé au client", "إيصال مقدم الخدمة للعميل"],
  CLIENT_TRIAL_ENDING: ["Fin prochaine de l’essai client", "قرب نهاية تجربة العميل"],
  CLIENT_TRIAL_EXPIRED: ["Essai client terminé", "انتهاء تجربة العميل"],
  DIAGNOSTIC_REEVALUATION_REQUIRED: ["Diagnostic à réévaluer", "تشخيص يحتاج إعادة تقييم"],
  FRANCHISE_DAILY_DIGEST: ["Résumé quotidien du franchisé", "الملخص اليومي لصاحب الامتياز"],
  MISSION_REMINDER: ["Rappel de mission", "تذكير بالمهمة"],
  ORGANIZATION_JOIN_OWNER: ["Demande d’adhésion à une organisation", "طلب الانضمام إلى مؤسسة"],
  PROVIDER_BILLING_PDF: ["Facture prestataire (PDF)", "فاتورة مقدم الخدمة (PDF)"],
  PROVIDER_COMPANY_REVIEW: ["Revue de l’entreprise prestataire", "مراجعة مقاولة مقدم الخدمة"],
  PROVIDER_PAYMENT_DUE: ["Paiement prestataire à venir", "دفعة مستحقة لمقدم الخدمة"],
  PROVIDER_PRE_STATEMENT: ["Pré-relevé prestataire", "الكشف المسبق لمقدم الخدمة"],
  REQUIRED_DOCUMENT_EXPIRY: ["Document obligatoire bientôt expiré", "قرب انتهاء وثيقة إلزامية"],
  SYSTEM_ALERT: ["Alerte système", "تنبيه النظام"],
};

const DECISIONS: Record<string, Pair> = {
  APPROVE: ["Approuvée", "موافق عليها"],
  APPROVED: ["Approuvée", "موافق عليها"],
  REJECT: ["Refusée", "مرفوضة"],
  REJECTED: ["Refusée", "مرفوضة"],
  REQUEST_CHANGES: ["Modifications demandées", "تعديلات مطلوبة"],
};

const ENVIRONMENTS: Record<string, Pair> = {
  DEVELOPMENT: ["Environnement de développement", "بيئة التطوير"],
  STAGING: ["Environnement de recette", "بيئة الاختبار"],
  PRODUCTION: ["Production", "الإنتاج"],
};

const STATUSES: Record<string, Pair> = {
  ACTIVE: ["Active", "نشطة"],
  VERIFIED: ["Vérifiée", "متحقق منها"],
  DRAFT: ["Brouillon", "مسودة"],
  RETIRED: ["Retirée", "مسحوبة"],
  DISABLED: ["Désactivée", "معطلة"],
  ARCHIVED: ["Archivée", "مؤرشفة"],
};

/** Mot technique → terme métier imposé par le glossaire admin. */
export const ADMIN_GLOSSARY: Record<string, Pair> = {
  "quatre yeux": ["double validation", "تحقق مزدوج"],
  AAL2: ["authentification renforcée", "المصادقة المعززة"],
  MFA: ["authentification renforcée", "المصادقة المعززة"],
  snapshot: ["instantané", "لقطة"],
  release: ["publication", "نشر"],
  ledger: ["journal comptable", "الدفتر المحاسبي"],
};

function humanizeCode(code: string): string {
  const words = code
    .replace(/[_-]+/gu, " ")
    .replace(/\b[0-9A-F]{8,}\b/giu, "")
    .trim()
    .toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : code;
}

/** Code technique interne à 32 caractères hexadécimaux (modèle créé par un scénario automatique). */
function isGeneratedCode(code: string): boolean {
  return /[0-9A-F]{16,}/u.test(code);
}

/**
 * Libellé lisible d'un modèle de notification. Le sujet actif, s'il existe, sert de libellé
 * pour les modèles personnalisés ; le code reste disponible dans les détails techniques.
 */
export function notificationTemplateLabel(code: string, locale: Locale, activeSubject?: string | null): string {
  const known = NOTIFICATION_TEMPLATES[code];
  if (known) return pick(known, locale);
  const subject = activeSubject?.replace(/\{\{[^}]+\}\}/gu, "").replace(/\s+/gu, " ").trim();
  if (subject) return subject;
  if (isGeneratedCode(code)) return locale === "ar" ? "نموذج إشعار مخصص" : "Modèle de notification personnalisé";
  return humanizeCode(code);
}

export function decisionLabel(code: string, locale: Locale): string {
  const known = DECISIONS[code.toUpperCase()];
  return known ? pick(known, locale) : humanizeCode(code);
}

export function environmentLabel(code: string, locale: Locale): string {
  const known = ENVIRONMENTS[code.toUpperCase()];
  return known ? pick(known, locale) : humanizeCode(code);
}

export function adminStatusLabel(code: string, locale: Locale): string {
  const known = STATUSES[code.toUpperCase()];
  return known ? pick(known, locale) : humanizeCode(code);
}

/** 750 points de base → « 7,5 % » ; calcul entier, sans flottant. */
export function basisPointsLabel(basisPoints: number, locale: Locale): string {
  if (!Number.isInteger(basisPoints)) return String(basisPoints);
  const sign = basisPoints < 0 ? "-" : "";
  const abs = Math.abs(basisPoints);
  const units = Math.trunc(abs / 100);
  const cents = abs % 100;
  const decimals = cents === 0 ? "" : `${locale === "ar" ? "٫" : ","}${String(cents).padStart(2, "0").replace(/0$/u, "")}`;
  return `${sign}${units}${decimals} %`;
}

/** BONUS_9343D121_AR → « Bonus de parrainage · version arabe ». */
export function rewardRuleLabel(code: string, locale: Locale): string {
  const match = /^([A-Z]+)_[0-9A-F]{6,}(?:_(FR|AR))?$/u.exec(code);
  if (!match) return humanizeCode(code);
  const kind = match[1] === "BONUS"
    ? pick(["Bonus de parrainage", "مكافأة الإحالة"], locale)
    : humanizeCode(match[1] ?? code);
  if (!match[2]) return kind;
  const variant = match[2] === "AR" ? pick(["version arabe", "النسخة العربية"], locale) : pick(["version française", "النسخة الفرنسية"], locale);
  return `${kind} · ${variant}`;
}

/** Remplace le jargon interne par les termes du glossaire dans un texte affiché. */
export function applyAdminGlossary(text: string, locale: Locale): string {
  let out = text;
  for (const [term, pair] of Object.entries(ADMIN_GLOSSARY)) {
    out = out.replace(new RegExp(`\\b${term}\\b`, "giu"), pick(pair, locale));
  }
  return out;
}
