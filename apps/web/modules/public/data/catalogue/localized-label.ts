import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** The bundled service/category sources contain French labels only; an Arabic
 * label may be supplied only when it comes from approved catalogue content. */
export function publicCatalogueLabel(nameFr: string, locale: Locale, approvedNameAr?: string | null): string {
  if (locale === "fr") return nameFr;
  if (approvedNameAr?.trim()) return approvedNameAr.trim();
  return `الاسم العربي غير متاح — بالفرنسية: ${nameFr}`;
}

export const publicCatalogueTranslationNotice = {
  fr: "",
  ar: "لا تتوفر بعد أسماء عربية معتمدة لبعض الخدمات والفئات. تُعرض أسماؤها المرجعية بالفرنسية مع تنبيه صريح؛ يمكنكم وصف احتياجكم بالعربية أو البحث بالفرنسية أو بمصطلحات المجالات العربية.",
} as const;

const descriptionTemplateFr = /^Prestation structurée de .+ comprenant cadrage, exécution, contrôle, documentation et réception\.$/u;

/** Every bundled description follows one French template; in Arabic it is rebuilt
 * from the approved Arabic name, otherwise the French text is kept and marked as such. */
export function publicServiceDescription(descriptionFr: string, locale: Locale, approvedNameAr?: string | null): { text: string; lang: Locale } {
  const nameAr = approvedNameAr?.trim();
  if (locale === "ar" && nameAr && descriptionTemplateFr.test(descriptionFr)) {
    return { text: `خدمة منظَّمة: ${nameAr}، تشمل التأطير والتنفيذ والمراقبة والتوثيق والاستلام.`, lang: "ar" };
  }
  return { text: descriptionFr, lang: "fr" };
}
