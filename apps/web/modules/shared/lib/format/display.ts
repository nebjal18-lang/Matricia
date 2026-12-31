import { casablancaInitialOffsetSeconds, casablancaTransitions } from "./display-casablanca-data";

// Stable FR/AR display contract: no host CLDR abbreviation/punctuation changes at hydration.
const civilMonths = {
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
  ar: ["يناير", "فبراير", "مارس", "أبريل", "ماي", "يونيو", "يوليوز", "غشت", "شتنبر", "أكتوبر", "نونبر", "دجنبر"],
} as const;

export function shortReference(value: string, keep = 8) {
  const clean = value.trim();
  if (!clean) return "—";
  if (clean.length <= keep * 2 + 1) return clean;
  return `${clean.slice(0, keep)}…${clean.slice(-4)}`;
}

/**
 * Formats an instant as Casablanca wall clock.
 * Uses the bundled, versioned IANA transitions on both server and browser.
 * Host ICU timezone databases must not decide the civil date independently.
 */
/** Casablanca wall clock as a Date whose UTC fields are the civil fields; null when invalid. */
export function casablancaWallClock(value: string | number | Date): Date | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  let offset = casablancaInitialOffsetSeconds;
  for (const [instant, civilOffset] of casablancaTransitions) {
    if (date.getTime() < instant * 1000) break;
    offset = civilOffset;
  }
  const wall = new Date(date.getTime() + offset * 1000);
  return Number.isNaN(wall.getTime()) ? null : wall;
}

/**
 * `Intl.DateTimeFormat` on the Casablanca clock. The civil time comes from the bundled
 * transitions, so an outdated server or browser timezone database cannot shift it.
 */
export function casablancaDateFormat(locales: string, options: Omit<Intl.DateTimeFormatOptions, "timeZone" | "timeZoneName"> = {}) {
  // The short Arabic date is written « 19/11/2026 » with invisible marks that scramble it inside a sentence.
  // Arabic screens therefore name the month, as everywhere else. `toISOString` throws on an invalid instant.
  if (/^ar\b/u.test(locales) && (options.dateStyle === "medium" || options.dateStyle === "short")) {
    const readable = options.timeStyle ? formatDateTimeCasablanca : formatDateCasablanca;
    return { format: (value: string | number | Date) => readable(new Date(value).toISOString(), "ar") };
  }
  // « fr-MA » shortens June to « jui. », too close to « juil. ». « fr-FR » writes « juin » and is otherwise the same.
  const format = new Intl.DateTimeFormat(locales === "fr-MA" ? "fr-FR" : locales, { ...options, timeZone: "UTC" });
  // An invalid instant stays invalid, so `format` throws exactly like the native formatter.
  return { format: (value: string | number | Date) => format.format(casablancaWallClock(value) ?? new Date(Number.NaN)) };
}

/** Civil day in Casablanca (YYYY-MM-DD), identical on server and browser. */
export function casablancaDayKey(value: string | Date): string {
  const wall = casablancaWallClock(value);
  if (!wall) return "";
  return `${wall.getUTCFullYear()}-${String(wall.getUTCMonth() + 1).padStart(2, "0")}-${String(wall.getUTCDate()).padStart(2, "0")}`;
}

/** Civil date in Casablanca, identical on server and browser (no host ICU timezone). */
export function formatDateCasablanca(value: string, locale: "fr" | "ar") {
  const wall = casablancaWallClock(value);
  if (!wall) return value;
  return `${wall.getUTCDate()} ${civilMonths[locale][wall.getUTCMonth()]} ${wall.getUTCFullYear()}`;
}

export function formatDateTimeCasablanca(value: string, locale: "fr" | "ar") {
  const wall = casablancaWallClock(value);
  if (!wall) return value;
  // UTC getters read the already-resolved civil fields, never the host timezone.
  const day = wall.getUTCDate();
  const month = civilMonths[locale][wall.getUTCMonth()];
  const year = wall.getUTCFullYear();
  const hour = String(wall.getUTCHours()).padStart(2, "0");
  const minute = String(wall.getUTCMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}${locale === "ar" ? "،" : ","} ${hour}:${minute}`;
}

const civilMonthsLong = {
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  ar: civilMonths.ar,
} as const;

/** Mois civil « YYYY-MM » → « août 2026 » ; la valeur d’origine est rendue si elle n’est pas un mois valide. */
export function formatCivilMonth(value: string, locale: "fr" | "ar") {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/u.exec(value.trim());
  if (!match) return value;
  return `${civilMonthsLong[locale][Number(match[2]) - 1]} ${match[1]}`;
}

/** Jour civil « YYYY-MM-DD » → « 31 déc. 2026 », sans conversion de fuseau (c’est déjà une date civile). */
export function formatCivilDay(value: string, locale: "fr" | "ar") {
  const match = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/u.exec(value.trim());
  if (!match) return value;
  return `${Number(match[3])} ${civilMonths[locale][Number(match[2]) - 1]} ${match[1]}`;
}

/**
 * Remplace les dates ISO incrustées dans un libellé produit par le serveur (« sur la période 2026-08 »).
 * Les horodatages complets sont rendus en heure de Casablanca ; les jours et mois civils tels quels.
 */
export function humanizeIsoDatesInText(text: string, locale: "fr" | "ar") {
  return text.replace(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?|\b\d{4}-\d{2}-\d{2}\b|\b\d{4}-\d{2}\b(?!-)/gu, (token) =>
    token.includes("T") ? formatDateTimeCasablanca(token, locale) : token.length === 10 ? formatCivilDay(token, locale) : formatCivilMonth(token, locale));
}

export function formatMinorAmount(minor: string | number | bigint, currency: string, locale: "fr" | "ar") {
  if (typeof minor === "number" && !Number.isSafeInteger(minor)) {
    throw new RangeError("Minor amounts must be safe integers; use a string or bigint for larger amounts.");
  }
  const raw = String(minor).replace(/\s/g, "");
  if (!/^[+-]?\d+$/.test(raw)) {
    return `${minor} ${currency}`.trim();
  }
  const language = locale === "ar" ? "ar-MA" : "fr-MA";
  const formatter = new Intl.NumberFormat(language, { style: "currency", currency: currency || "MAD" });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  const scale = 10n ** BigInt(digits);
  const amount = BigInt(raw);
  const whole = amount / scale;
  const fraction = (amount < 0n ? -amount : amount) % scale;
  const localizedFraction = new Intl.NumberFormat(language, {
    useGrouping: false, minimumIntegerDigits: Math.max(1, digits), maximumFractionDigits: 0,
  }).format(fraction);
  // Negative sub-unit amounts need negative zero to retain the localized sign.
  return formatter.formatToParts(amount < 0n && whole === 0n ? -0 : whole)
    .map(part => part.type === "fraction" ? localizedFraction : part.value).join("");
}
