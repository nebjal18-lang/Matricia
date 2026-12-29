import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** One answer offered in the company profile. `value` is the stable French text stored in the versioned profile. */
export type ProfileChoice = { value: string; fr: string; ar: string };

const choice = (value: string, ar: string, fr: string = value): ProfileChoice => ({ value, fr, ar });

export const legalFormChoices: readonly ProfileChoice[] = [
  choice("SARL", "شركة ذات مسؤولية محدودة (SARL)", "SARL — société à responsabilité limitée"),
  choice("SARL AU", "شركة ذات مسؤولية محدودة بشريك وحيد (SARL AU)", "SARL AU — associé unique"),
  choice("SA", "شركة مساهمة (SA)", "SA — société anonyme"),
  choice("SAS", "شركة مساهمة مبسطة (SAS)", "SAS — société par actions simplifiée"),
  choice("SNC", "شركة التضامن (SNC)", "SNC — société en nom collectif"),
  choice("SCS", "شركة التوصية البسيطة (SCS)", "SCS — société en commandite simple"),
  choice("Auto-entrepreneur", "مقاول ذاتي", "Auto-entrepreneur"),
  choice("Personne physique (commerçant)", "شخص ذاتي (تاجر)", "Personne physique (commerçant)"),
  choice("Coopérative", "تعاونية", "Coopérative"),
  choice("Association", "جمعية", "Association"),
  choice("GIE", "مجموعة ذات النفع الاقتصادي (GIE)", "GIE — groupement d’intérêt économique"),
  choice("Autre", "أخرى", "Autre forme"),
];

export const sectorChoices: readonly ProfileChoice[] = [
  choice("Agriculture et agroalimentaire", "الفلاحة والصناعات الغذائية"),
  choice("Industrie et manufacture", "الصناعة والتصنيع"),
  choice("BTP et immobilier", "البناء والأشغال العمومية والعقار"),
  choice("Commerce et distribution", "التجارة والتوزيع"),
  choice("Transport et logistique", "النقل واللوجستيك"),
  choice("Tourisme, hôtellerie et restauration", "السياحة والفندقة والمطاعم"),
  choice("Technologies et services numériques", "التكنولوجيا والخدمات الرقمية"),
  choice("Services aux entreprises", "خدمات للمقاولات"),
  choice("Finance, assurance et comptabilité", "المالية والتأمين والمحاسبة"),
  choice("Santé et services sociaux", "الصحة والخدمات الاجتماعية"),
  choice("Éducation et formation", "التعليم والتكوين"),
  choice("Énergie, eau et environnement", "الطاقة والماء والبيئة"),
  choice("Artisanat", "الصناعة التقليدية"),
  choice("Autre secteur", "قطاع آخر"),
];

export const representativeTitleChoices: readonly ProfileChoice[] = [
  choice("Gérant", "مسيّر"),
  choice("Cogérant", "مسيّر مشارك"),
  choice("Président-directeur général", "الرئيس المدير العام"),
  choice("Directeur général", "المدير العام"),
  choice("Président", "الرئيس"),
  choice("Propriétaire exploitant", "المالك المستغل"),
  choice("Directeur administratif et financier", "المدير الإداري والمالي"),
  choice("Mandataire", "وكيل"),
  choice("Autre fonction", "وظيفة أخرى"),
];

export const representativePowerChoices: readonly ProfileChoice[] = [
  choice("Gérant statutaire", "مسيّر بموجب القانون الأساسي"),
  choice("Président ou directeur général de droit", "رئيس أو مدير عام بحكم القانون"),
  choice("Décision des associés ou de l’assemblée", "قرار الشركاء أو الجمعية العامة"),
  choice("Procuration signée", "وكالة موقعة"),
  choice("Délégation de pouvoir écrite", "تفويض كتابي للسلطة"),
  choice("Propriétaire de l’entreprise individuelle", "مالك المقاولة الفردية"),
];

/** Choices to render: the offered ones, plus a saved value from an older free-text profile so it is never lost. */
export function choicesWithCurrent(choices: readonly ProfileChoice[], current: string | null | undefined): readonly ProfileChoice[] {
  const saved = current?.trim();
  if (!saved || choices.some((item) => item.value === saved)) return choices;
  return [{ value: saved, fr: saved, ar: saved }, ...choices];
}

export function choiceLabel(item: ProfileChoice, locale: Locale): string {
  return locale === "ar" ? item.ar : item.fr;
}
