import type { Locale } from "@/modules/shared/lib/i18n/locale";

const SEVERITY: Record<string, readonly [string, string]> = {
  INFO: ["Information", "معلومة"],
  WARNING: ["À surveiller", "للمتابعة"],
  LOW: ["Faible", "منخفضة"],
  MEDIUM: ["Moyenne", "متوسطة"],
  HIGH: ["Élevée", "مرتفعة"],
  CRITICAL: ["Critique", "حرجة"],
};

/** Readable severity for quality rows: the technical code never reaches the screen. */
export function franchiseSeverityLabel(severity: string | null | undefined, locale: Locale): string {
  const entry = SEVERITY[(severity ?? "").toUpperCase()];
  if (entry) return entry[locale === "ar" ? 1 : 0];
  return locale === "ar" ? "غير محددة" : "Non précisée";
}

export function franchiseQualityMeta(input: { severity: string | null | undefined; blocking?: boolean | null }, locale: Locale): string {
  const parts = [`${locale === "ar" ? "الخطورة" : "Gravité"} : ${franchiseSeverityLabel(input.severity, locale)}`];
  if (input.blocking) parts.push(locale === "ar" ? "مانعة" : "Bloquante");
  return parts.join(" · ");
}
