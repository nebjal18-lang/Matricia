import type { Locale } from "./locale";

/** Names of the ten libraries, for the screens that only receive a library code. */
const NAMES: Record<string, [string, string]> = {
  ACC: ["Comptabilité, fiscalité et finance", "المحاسبة والضرائب والمالية"],
  COM: ["Communication, marketing et création", "التواصل والتسويق والإبداع"],
  IT: ["Informatique, cybersécurité et data", "المعلوميات والأمن السيبراني والبيانات"],
  BTP: ["BTP, immobilier et maintenance", "البناء والأشغال العمومية والعقار والصيانة"],
  HR: ["Ressources humaines et formation", "الموارد البشرية والتكوين"],
  INS: ["Assurance et gestion des risques", "التأمين وتدبير المخاطر"],
  LEGAL: ["Juridique, conformité et gouvernance", "الشؤون القانونية والامتثال والحكامة"],
  LOG: ["Achats, logistique et chaîne d’approvisionnement", "المشتريات واللوجستيك وسلسلة الإمداد"],
  QHSE: ["Qualité, HSE et certifications", "الجودة والصحة والسلامة والبيئة والشهادات"],
  SALES: ["Commercial, vente et expérience client", "التجارة والمبيعات وتجربة العملاء"],
};

export function libraryName(code: string, locale: Locale): string {
  return NAMES[code]?.[locale === "ar" ? 1 : 0] ?? code;
}

/**
 * Name of a published library version. Some published versions still carry the French text in their
 * Arabic field: those show the curated Arabic name instead. A real Arabic name is never replaced.
 */
export function publishedLibraryName(nameFr: string, nameAr: string, locale: Locale): string {
  if (locale !== "ar") return nameFr;
  if (/\p{Script=Arabic}/u.test(nameAr)) return nameAr;
  return Object.values(NAMES).find(([fr]) => fr === nameFr)?.[1] ?? nameAr;
}
