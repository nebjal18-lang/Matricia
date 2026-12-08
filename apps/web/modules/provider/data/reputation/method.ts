import type { ReputationDimension } from "./model";

/**
 * How each reputation criterion is measured, as computed by
 * refresh_authoritative_provider_reputation (migration 20260913019100) under
 * policy PROVIDER-REPUTATION-V1. The weights are pinned by the check constraint
 * on provider_reputation_policy_versions.weights; a new policy needs a new entry here.
 *
 * Each criterion is the average of its evidence events (0 to 100 %); the overall
 * score is the weighted average of the six criteria.
 */
export type ReputationCriterionMethod = { dimension: ReputationDimension; weightPercent: number; measure: { fr: string; ar: string }; improve: { fr: string; ar: string } };

export const REPUTATION_METHOD_POLICY = "PROVIDER-REPUTATION-V1";

export const reputationMethod: readonly ReputationCriterionMethod[] = [
  {
    dimension: "QUALITY",
    weightPercent: 20,
    measure: { fr: "Part des critères de réception jugés conformes sur vos livrables acceptés, et note de qualité donnée par le client.", ar: "نسبة معايير الاستلام المطابقة في مخرجاتكم المقبولة، وتقييم الجودة الذي يمنحه الزبون." },
    improve: { fr: "Relisez la checklist de chaque mission avant d’envoyer : chaque critère conforme compte.", ar: "راجعوا قائمة التحقق لكل مهمة قبل الإرسال: كل معيار مطابق يحتسب." },
  },
  {
    dimension: "DELIVERY",
    weightPercent: 20,
    measure: { fr: "Jalon validé à la date prévue : 100 %. Chaque jour de retard retire 5 points.", ar: "مرحلة مصادق عليها في موعدها: 100 %. كل يوم تأخير ينقص 5 نقاط." },
    improve: { fr: "Suivez votre planning et prévenez le client avant l’échéance si un jalon glisse.", ar: "تابعوا تخطيطكم وأخبروا الزبون قبل الموعد إذا تأخرت مرحلة." },
  },
  {
    dimension: "COMPLIANCE",
    weightPercent: 20,
    measure: { fr: "Conformité des livrables aux critères du contrat, et note de conformité donnée par le client.", ar: "مطابقة المخرجات لمعايير العقد، وتقييم المطابقة الذي يمنحه الزبون." },
    improve: { fr: "Joignez les preuves demandées pour chaque critère et respectez le périmètre signé.", ar: "أرفقوا الإثباتات المطلوبة لكل معيار واحترموا النطاق الموقع." },
  },
  {
    dimension: "RESPONSIVENESS",
    weightPercent: 15,
    measure: { fr: "Réponse à une demande de devis avant sa date limite : 100 %. Après : 0 %.", ar: "الرد على طلب عرض قبل آخر أجل: 100 %. بعده: 0 %." },
    improve: { fr: "Répondez ou déclinez chaque demande avant sa date limite.", ar: "ردوا على كل طلب أو اعتذروا عنه قبل آخر أجل." },
  },
  {
    dimension: "SATISFACTION",
    weightPercent: 15,
    measure: { fr: "Note de satisfaction laissée par le client à la fin de la mission.", ar: "تقييم الرضا الذي يتركه الزبون في نهاية المهمة." },
    improve: { fr: "Tenez le client informé dans la messagerie et répondez vite à ses questions.", ar: "أبقوا الزبون على اطلاع في المراسلة وأجيبوا بسرعة عن أسئلته." },
  },
  {
    dimension: "FINANCE",
    weightPercent: 10,
    measure: { fr: "Chaque événement financier d’une mission compte 100 %, sauf une pénalité, qui compte 0 %.", ar: "كل حدث مالي في مهمة يحتسب 100 %، باستثناء الغرامة التي تحتسب 0 %." },
    improve: { fr: "Évitez les pénalités prévues au contrat : livrez à temps et respectez le périmètre signé.", ar: "تجنبوا الغرامات المنصوص عليها في العقد: سلموا في الوقت واحترموا النطاق الموقع." },
  },
];
