/**
 * Accord en nombre sans « (s) ». Le français distingue un/plusieurs ; l’arabe suit les catégories CLDR
 * (zero, one, two, few, many, other). Chaque forme contient « {n} » là où le nombre doit apparaître.
 */
export type FrenchForms = { one: string; other: string };
export type ArabicForms = { one: string; two?: string; few: string; other: string; zero?: string; many?: string };

const rules = { fr: new Intl.PluralRules("fr"), ar: new Intl.PluralRules("ar") } as const;

export function pluralFr(count: number, forms: FrenchForms): string {
  const form = rules.fr.select(count) === "one" ? forms.one : forms.other;
  return form.replaceAll("{n}", String(count));
}

export function pluralAr(count: number, forms: ArabicForms): string {
  const category = rules.ar.select(count);
  const form = (category === "zero" ? forms.zero : category === "one" ? forms.one : category === "two" ? forms.two : category === "few" ? forms.few : category === "many" ? forms.many : undefined) ?? forms.other;
  return form.replaceAll("{n}", String(count));
}

export function plural(count: number, locale: "fr" | "ar", fr: FrenchForms, ar: ArabicForms): string {
  return locale === "ar" ? pluralAr(count, ar) : pluralFr(count, fr);
}
