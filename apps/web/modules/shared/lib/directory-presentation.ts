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

/**
 * Seuls des noms qu'aucune entreprise réelle ne porte masquent une organisation :
 * identifiant technique, libellé exact d'un jeu de recette, ou marque de la
 * plateforme accompagnée de « démo / test / recette ». « Demo Conseil SARL » ou
 * « P12 Logistique » restent visibles : une entreprise masquée ne serait jamais validée.
 * La fonction SQL admin_lab_organization_name_v1 applique la même règle.
 */
const TEST_ORGANIZATION_NAME_RE = [
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/iu,
  /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{12,32}\b/iu,
  /^p\d{2}(?:\s+[a-z])?$/iu,
  /^p\d{2}\s+(?:r[oô]les|e2e)(?!\p{L})/iu,
  /^p\d{2}(?!\p{L}).*(?:provider\s+cible|cible\s+provider|fixture|seed)/iu,
  /^(?:client\s+test|عميل\s+اختبار)(?:\s+[a-z0-9])?$/iu,
  /^test\s+local(?!\p{L})/iu,
  /(?<!\p{L})recette\s+locale(?!\p{L})/iu,
  /^demo\s+(?:client|provider)(?!\p{L}).*(?<!\p{L})film(?!\p{L})/iu,
  /^comparatif\s+d[eé]mo(?!\p{L})/iu,
  /^prestataire\s*[-–]\s*biblioth/iu,
  /(?<!\p{L})biblioth[eè]que\s+concurrence(?!\p{L})/iu,
] as const;

const PLATFORM_BRAND_RE = /(?<!\p{L})matricia(?!\p{L})/iu;
const TEST_WORD_RE = /(?<!\p{L})(?:d[eé]mo|test|recette|validation)(?!\p{L})/iu;

export function isTestOrganizationName(value: string): boolean {
  const name = value.trim();
  if (!name) return false;
  if (TEST_ORGANIZATION_NAME_RE.some((pattern) => pattern.test(name))) return true;
  return PLATFORM_BRAND_RE.test(name) && TEST_WORD_RE.test(name);
}

function phaseLabDisplayLabel(slot: string | undefined, locale: Locale): string {
  if (locale === "ar") return slot ? `عميل اختبار ${slot}` : "عميل اختبار";
  return slot ? `Client test ${slot}` : "Client test";
}

/** E2E / lab / Démo identities that must not flood operational directories by default. */
export function isDirectoryFixture(row: DirectoryPersonInput): boolean {
  const email = (row.email ?? "").toLowerCase();
  const local = email.split("@")[0] ?? "";
  const name = `${row.displayName ?? ""} ${row.givenName ?? ""} ${row.familyName ?? ""}`.toLowerCase();
  const personName = `${row.givenName ?? ""} ${row.familyName ?? ""}`;
  if (email.endsWith("@example.invalid") || email.endsWith("@example.com") || email.includes(".invalid")) return true;
  if (/\be2e\b/u.test(email)) return true;
  if (local.startsWith("demo.") || local.startsWith("demo_") || local.includes(".demo.")) return true;
  if (DEMO_NAME_RE.test(personName) || /p0\d[\s_-]?e2e/iu.test(name)) return true;
  // displayName et organizationName peuvent être une raison sociale : règle des organisations.
  return isTestOrganizationName(row.displayName ?? "") || isTestOrganizationName(row.organizationName ?? "");
}

/** Lab / E2E organizations whose technical names stay out of default directories. */
export function isDirectoryOrgFixture(name: string, legalName = ""): boolean {
  return isTestOrganizationName(name) || isTestOrganizationName(legalName);
}

export function fixturesHiddenLabel(count: number, locale: Locale): string {
  return locale === "ar"
    ? `${count} عنصر اختبار / تجريبي مخفي.`
    : `${count} élément(s) de test / démo masqué(s).`;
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
  return locale === "ar" ? "حساب" : "Compte";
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
