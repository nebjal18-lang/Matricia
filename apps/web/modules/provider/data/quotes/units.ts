/** Names of the units a quote line may carry. The code is stored; the reader sees the name. */
const names: Record<string, readonly [string, string]> = {
  FORFAIT: ["forfait", "حزمة"], JOUR: ["jour", "يوم"], HEURE: ["heure", "ساعة"], MOIS: ["mois", "شهر"], UNIT: ["unité", "وحدة"],
  DAY: ["jour", "يوم"], HOUR: ["heure", "ساعة"], MONTH: ["mois", "شهر"], M2: ["m²", "م²"], ML: ["mètre linéaire", "متر طولي"], KG: ["kg", "كلغ"],
};

/** Units offered in the quote form, in the order of use. */
export const quoteUnitCodes = ["FORFAIT", "JOUR", "HEURE", "MOIS", "UNIT", "M2", "ML", "KG"] as const;

export function quoteUnitLabel(code: string, locale: "fr" | "ar") {
  return names[code]?.[locale === "ar" ? 1 : 0] ?? code.toLowerCase();
}
