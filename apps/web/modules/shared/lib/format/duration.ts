import type { Locale } from "@/modules/shared/lib/i18n/locale";

const AR = {
  day: ["يوم واحد", "يومان", "أيام", "يوماً"],
  hour: ["ساعة واحدة", "ساعتان", "ساعات", "ساعة"],
  minute: ["دقيقة واحدة", "دقيقتان", "دقائق", "دقيقة"],
} as const;

function part(count: number, unit: keyof typeof AR, locale: Locale): string {
  if (locale === "ar") {
    if (count === 1) return AR[unit][0];
    if (count === 2) return AR[unit][1];
    return `${count} ${count % 100 >= 3 && count % 100 <= 10 ? AR[unit][2] : AR[unit][3]}`;
  }
  const name = { day: "jour", hour: "heure", minute: "minute" }[unit];
  return `${count} ${name}${count > 1 ? "s" : ""}`;
}

/** 4320 minutes → « 3 jours ». Two units at most: a delay is read, not calculated. */
export function minutesInWords(minutes: number, locale: Locale): string {
  const days = Math.floor(minutes / 1440), hours = Math.floor((minutes % 1440) / 60), rest = minutes % 60;
  const parts = [days ? part(days, "day", locale) : "", hours ? part(hours, "hour", locale) : "", rest && !days ? part(rest, "minute", locale) : ""].filter(Boolean);
  if (parts.length === 0) return locale === "ar" ? "فوراً" : "tout de suite";
  return parts.join(locale === "ar" ? " و" : " et ");
}
