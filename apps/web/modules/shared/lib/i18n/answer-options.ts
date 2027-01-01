import { isMoroccoRegionCode,moroccoRegionName } from "@/modules/shared/lib/geo/morocco-regions";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Many catalogue questions were published with their choices as bare codes (« A_LA_LIVRAISON »). The code stays the
 * stored answer; people read these words. A choice that is not a known code is shown as it was written.
 */
const answerOptions: Record<string, { fr: string; ar: string }> = {
  YES: { fr: "Oui", ar: "نعم" },
  NO: { fr: "Non", ar: "لا" },
  PARTIAL: { fr: "En partie", ar: "جزئياً" },
  UNKNOWN: { fr: "Je ne sais pas", ar: "لا أعرف" },
  LOW: { fr: "Faible", ar: "منخفض" },
  MEDIUM: { fr: "Moyen", ar: "متوسط" },
  HIGH: { fr: "Élevé", ar: "مرتفع" },
  INEXISTANT: { fr: "Rien en place", ar: "لا شيء قائم" },
  INFORMEL: { fr: "Fait sans règle écrite", ar: "يُنجز دون قاعدة مكتوبة" },
  PARTIEL: { fr: "En place en partie", ar: "قائم جزئياً" },
  FORMALISE: { fr: "Écrit et appliqué", ar: "مكتوب ومطبق" },
  MESURE_ET_AMELIORE: { fr: "Suivi et amélioré régulièrement", ar: "يُتابع ويُحسّن بانتظام" },
  ACOMPTE_SOLDE: { fr: "Acompte puis solde", ar: "دفعة أولى ثم الباقي" },
  PAR_JALONS: { fr: "Paiement par étapes", ar: "الدفع حسب المراحل" },
  MENSUEL: { fr: "Paiement mensuel", ar: "دفع شهري" },
  A_LA_LIVRAISON: { fr: "Paiement à la livraison", ar: "الدفع عند التسليم" },
  A_NEGOCIER: { fr: "À négocier", ar: "قابل للتفاوض" },
  FORMATION: { fr: "Formation", ar: "تكوين" },
  TRANSFERT_COMPETENCES: { fr: "Transfert de compétences", ar: "نقل الخبرة" },
  SUPPORT: { fr: "Assistance", ar: "دعم" },
  MAINTENANCE: { fr: "Maintenance", ar: "صيانة" },
  ACCOMPAGNEMENT: { fr: "Accompagnement", ar: "مواكبة" },
  AUCUN: { fr: "Aucun besoin", ar: "لا حاجة" },
  ENTRETIENS: { fr: "Entretiens", ar: "مقابلات" },
  REVUE_DOCUMENTAIRE: { fr: "Lecture de vos documents", ar: "دراسة وثائقكم" },
  ETUDE_DOCUMENTAIRE: { fr: "Étude de documents", ar: "دراسة وثائق" },
  TESTS: { fr: "Tests", ar: "اختبارات" },
  ECHANTILLONNAGE: { fr: "Vérification d’un échantillon", ar: "فحص عينة" },
  OBSERVATION: { fr: "Observation sur place", ar: "ملاحظة ميدانية" },
  QUESTIONNAIRE: { fr: "Questionnaire", ar: "استبيان" },
  ANALYSE_DONNEES: { fr: "Analyse de données", ar: "تحليل البيانات" },
  SUR_SITE: { fr: "Sur place", ar: "في الموقع" },
  A_DISTANCE: { fr: "À distance", ar: "عن بُعد" },
  SYNTHESE_DIRECTION: { fr: "Synthèse pour la direction", ar: "خلاصة للإدارة" },
  RAPPORT_DETAILLE: { fr: "Rapport détaillé", ar: "تقرير مفصل" },
  RAPPORT_ET_PLAN_ACTION: { fr: "Rapport et plan d’action", ar: "تقرير وخطة عمل" },
  RESTITUTION_ET_ATELIER: { fr: "Présentation des résultats et atelier", ar: "عرض النتائج وورشة عمل" },
};

export function answerOptionLabel(option: string, locale: Locale): string {
  const code = option.trim();
  const known = answerOptions[code]?.[locale];
  if (known) return known;
  return isMoroccoRegionCode(code) ? moroccoRegionName(code, locale) : code;
}
