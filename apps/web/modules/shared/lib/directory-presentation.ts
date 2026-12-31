import type { Locale } from "@/modules/shared/lib/i18n/locale";

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/giu;
const DEMO_NAME_RE = /\bdémo\b|\bdemo\b/iu;

export type DirectoryPersonInput = {
  email?: string | null;
  displayName?: string | null;
  organizationName?: string | null;
  givenName?: string | null;
  familyName?: string | null;
};

function phaseLabDisplayLabel(slot: string | undefined, locale: Locale): string {
  if (locale === "ar") return slot ? `عميل اختبار ${slot}` : "عميل اختبار";
  return slot ? `Client test ${slot}` : "Client test";
}

/** E2E / lab / Démo identities that must not flood operational directories by default. */
export function isDirectoryFixture(row: DirectoryPersonInput): boolean {
  const email = (row.email ?? "").toLowerCase();
  const local = email.split("@")[0] ?? "";
  const personName = `${row.givenName ?? ""} ${row.familyName ?? ""}`;
  if (email.endsWith("@example.invalid") || email.endsWith("@example.com") || email.includes(".invalid")) return true;
  if (/\be2e\b/u.test(email)) return true;
  if (local.startsWith("demo.") || local.startsWith("demo_") || local.includes(".demo.")) return true;
  // Une organisation n’est jamais jugée sur son nom : voir test-accounts (case « compte de test »).
  return DEMO_NAME_RE.test(personName) || /p0\d[\s_-]?e2e/iu.test(personName);
}

export function fixturesHiddenLabel(count: number, locale: Locale): string {
  return locale === "ar"
    ? `${count} سطر لحسابات اختبار مخفي.`
    : count === 1 ? "1 ligne de compte de test masquée." : `${count} lignes de comptes de test masquées.`;
}

function looksLikeTechnicalIdentity(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.includes("@")) return true;
  if (UUID_RE.test(trimmed)) return true;
  UUID_RE.lastIndex = 0;
  if (/\be2e\b/iu.test(trimmed)) return true;
  return false;
}

function titleCaseWords(value: string): string {
  return value
    .split(/\s+/u)
    .filter(Boolean)
    .map((part) => part.charAt(0).toLocaleUpperCase() + part.slice(1))
    .join(" ");
}

/** Human organization label (never a raw UUID / E2E blob / bare P05 code). */
export function organizationDisplayLabel(name: string | null | undefined, locale: Locale): string {
  if (!name?.trim()) return locale === "ar" ? "بدون مؤسسة" : "Sans organisation";
  const trimmed = name.trim();
  const directPhase = trimmed.match(/^P(\d{2})(?:\s+([A-Z]))?$/u);
  if (directPhase) return phaseLabDisplayLabel(directPhase[2], locale);
  if (/^(?:client\s+test|عميل\s+اختبار)(?:\s+[\p{L}\p{N}]+)?$/iu.test(trimmed)) return trimmed;
  // Un nom commercial (« E2E Logistics », « P12 Logistique ») reste intact : seuls les libellés techniques sont nettoyés.
  const hasIdentifier = new RegExp(UUID_RE.source, "iu").test(name) || name.includes("@");
  if (!hasIdentifier && !/^p\d{2}\s+(?:e2e|r[oô]les)\b/iu.test(trimmed)) return trimmed;
  const cleaned = name
    .replace(UUID_RE, " ")
    .replace(/\be2e\b/giu, " ")
    .replace(/\b(SUPERSEDED|COMPLETED|ARCHIVED|ACTIVE|DRAFT|PENDING|IN_PROGRESS|IN_REVIEW|RETIRED|TERMINATED)\b/giu, " ")
    .replace(/\s+/gu, " ")
    .trim();
  const cleanedPhase = cleaned.match(/^P(\d{2})(?:\s+([A-Z]))?$/u);
  if (cleanedPhase) return phaseLabDisplayLabel(cleanedPhase[2], locale);
  return cleaned.length >= 2 ? cleaned : (locale === "ar" ? "بدون مؤسسة" : "Sans organisation");
}

/** Human person label from ORG-002 fields (given/family) or cleaned display/email. */
export function personDisplayLabel(
  row: Pick<DirectoryPersonInput, "displayName" | "email" | "givenName" | "familyName">,
  locale: Locale,
): string {
  const given = row.givenName?.trim();
  const family = row.familyName?.trim();
  if (given && family) return `${given} ${family}`;
  if (given || family) return (given || family)!;
  const display = row.displayName?.trim();
  if (display && !looksLikeTechnicalIdentity(display)) return display;
  const email = row.email?.trim();
  if (email) {
    const local = email.split("@")[0] ?? "";
    const cleaned = local
      .replace(UUID_RE, " ")
      .replace(/\be2e\b/giu, " ")
      .replace(/[_.-]+/gu, " ")
      .replace(/\s+/gu, " ")
      .trim();
    if (cleaned.length >= 2) return titleCaseWords(cleaned);
  }
  return locale === "ar" ? "حساب بلا اسم" : "Compte sans nom";
}

export function personContactLine(row: { email?: string | null; phone?: string | null; preferredLocale?: string | null; userId?: string }): string {
  const parts = [row.email?.trim(), row.phone?.trim(), row.preferredLocale?.trim()].filter(Boolean);
  return parts.join(" · ") || "—";
}

/** Stable avatar glyph from given name first, never from an org/email blob when a person name exists. */
export function personAvatarInitial(
  row: Pick<DirectoryPersonInput, "displayName" | "email" | "givenName" | "familyName">,
  locale: Locale,
): string {
  const given = row.givenName?.trim();
  if (given) return given.charAt(0).toLocaleUpperCase(locale === "ar" ? "ar" : "fr");
  const family = row.familyName?.trim();
  if (family) return family.charAt(0).toLocaleUpperCase(locale === "ar" ? "ar" : "fr");
  const label = personDisplayLabel(row, locale).trim();
  return (label.charAt(0) || "?").toLocaleUpperCase(locale === "ar" ? "ar" : "fr");
}

export function scopeLabelsLine(scopes: readonly string[], empty: string): string {
  const clean = [...new Set(scopes.map((item) => item.trim()).filter(Boolean))];
  return clean.length ? clean.join(" · ") : empty;
}
