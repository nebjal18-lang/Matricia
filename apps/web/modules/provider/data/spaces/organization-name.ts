/**
 * Commercial display name of an organization.
 * Technical suffixes (UUID or 32-hex run identifiers appended by provisioning
 * or test runs) are never shown to a professional user.
 */
const technicalSuffix = /[\s·_-]*(?:[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}|[0-9a-f]{24,})\s*$/i;

export function organizationDisplayName(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim();
  const cleaned = trimmed.replace(technicalSuffix, "").trim();
  return cleaned || trimmed;
}
