import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Libellés FR/AR des codes métier affichés dans l’espace franchise. Un code inconnu n’est jamais
 * montré brut : il est rendu lisible (« LIBRARY_QUALITY » → « Library quality ») en dernier recours.
 */
type Labels = Record<string, readonly [fr: string, ar: string]>;

const ALERT_TYPES: Labels = {
  KPI_THRESHOLD: ["Seuil d’indicateur", "حد المؤشر"],
  LIBRARY_QUALITY: ["Qualité de la bibliothèque", "جودة المكتبة"],
  SLA: ["Délai de service", "أجل الخدمة"],
  FAVORITISM_RISK: ["Risque de favoritisme", "خطر المحاباة"],
  COMPLIANCE: ["Conformité", "الامتثال"],
  FINANCE: ["Finance", "المالية"],
};

const ANSWER_TYPES: Labels = {
  YES_NO: ["Oui ou non", "نعم أو لا"],
  SINGLE_CHOICE: ["Choix unique", "اختيار واحد"],
  MULTIPLE_CHOICE: ["Choix multiples", "اختيارات متعددة"],
  SHORT_TEXT: ["Texte court", "نص قصير"],
  LONG_TEXT: ["Texte long", "نص طويل"],
  INTEGER: ["Nombre entier", "عدد صحيح"],
  DECIMAL: ["Nombre", "عدد"],
  NUMBER: ["Nombre", "عدد"],
  DATE: ["Date", "تاريخ"],
  MONEY: ["Montant", "مبلغ"],
  FILE: ["Document", "وثيقة"],
  RATING_5: ["Note sur 5", "تقييم من 5"],
  RATING_10: ["Note sur 10", "تقييم من 10"],
};

const MANDATE_ROLES: Labels = {
  FRANCHISE_OWNER: ["Propriétaire de la franchise", "مالك الامتياز"],
  FRANCHISE_MANAGER: ["Responsable de la franchise", "مدير الامتياز"],
  FRANCHISE_OPERATOR: ["Opérateur de la franchise", "مشغّل الامتياز"],
  FRANCHISE_EXPERT: ["Expert franchisé", "خبير الامتياز"],
  FRANCHISE_PROVIDER_MANAGER: ["Responsable du réseau de professionnels", "مسؤول شبكة المهنيين"],
  FRANCHISE_ACCOUNTING: ["Comptabilité de la franchise", "محاسبة الامتياز"],
  FRANCHISE_VIEWER: ["Lecture seule", "قراءة فقط"],
};

const REQUEST_CODES: Labels = {
  DRAFT: ["Brouillon", "مسودة"],
  NORMAL: ["Priorité normale", "أولوية عادية"],
  HIGH: ["Priorité haute", "أولوية مرتفعة"],
  URGENT: ["Urgent", "عاجل"],
  LOW: ["Priorité basse", "أولوية منخفضة"],
  TERRAIN: ["Sur site", "في الموقع"],
  ON_SITE: ["Sur site", "في الموقع"],
  REMOTE: ["À distance", "عن بُعد"],
  HYBRID: ["Mixte", "مختلط"],
};

const PROSPECT_SOURCES: Labels = {
  DIRECT: ["Contact direct", "تواصل مباشر"],
  REFERRAL: ["Recommandation", "توصية"],
  EVENT: ["Événement", "فعالية"],
  WEB: ["Site Matricia", "موقع Matricia"],
  TERRAIN: ["Prospection terrain", "تنقيب ميداني"],
  FIELD: ["Prospection terrain", "تنقيب ميداني"],
  NETWORK: ["Réseau", "الشبكة"],
  PARTNER: ["Partenaire", "شريك"],
};

function humanize(code: string): string {
  const words = code.toLowerCase().split(/[_\s]+/u).filter(Boolean).join(" ");
  return words ? words.charAt(0).toLocaleUpperCase("fr") + words.slice(1) : code;
}

function pick(labels: Labels, code: string | null | undefined, locale: Locale): string {
  if (!code) return "—";
  const entry = Object.hasOwn(labels, code) ? labels[code] : undefined;
  return entry ? entry[locale === "ar" ? 1 : 0] : humanize(code);
}

export const franchiseAlertTypeLabel = (code: string | null | undefined, locale: Locale) => pick(ALERT_TYPES, code, locale);
export const franchiseAnswerTypeLabel = (code: string | null | undefined, locale: Locale) => pick(ANSWER_TYPES, code, locale);
export const franchiseMandateRoleLabel = (code: string | null | undefined, locale: Locale) => pick(MANDATE_ROLES, code, locale);
export const franchiseProspectSourceLabel = (code: string | null | undefined, locale: Locale) => pick(PROSPECT_SOURCES, code, locale);
export const franchiseRequestCodeLabel = (code: string | null | undefined, locale: Locale) => pick(REQUEST_CODES, code, locale);

/** Plan correctif : son identifiant technique (ex. « DEMO_QUALITY ») n’est jamais un titre. */
export function franchiseCorrectivePlanTitle(version: number, locale: Locale): string {
  return locale === "ar" ? `خطة تصحيحية — الإصدار ${version}` : `Plan correctif — version ${version}`;
}
