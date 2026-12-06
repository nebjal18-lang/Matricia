import { z } from "zod";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export const AUDIT_PAGE_SIZE = 50;

export const auditEventRowSchema = z.object({
  id: z.union([z.number(), z.string()]).transform((value) => String(value)),
  organization_id: z.string().uuid().nullable(),
  actor_type: z.enum(["USER", "SERVICE", "SYSTEM"]),
  action: z.string(),
  resource_type: z.string(),
  resource_id: z.string().nullable(),
  occurred_at: z.string(),
});
export type AuditEventRow = z.infer<typeof auditEventRowSchema>;

export type AuditQuery = { page: number; action: string; resource: string };

const filterPattern = /^[A-Za-z0-9_.:-]{0,80}$/;

/** Filtres de recherche bornés : aucune valeur libre n’atteint la requête sans validation. */
export function parseAuditQuery(input: { page?: string; action?: string; resource?: string }): AuditQuery {
  const page = Math.max(1, Math.min(10_000, Number.parseInt(input.page ?? "1", 10) || 1));
  const clean = (value: string | undefined) => {
    const trimmed = (value ?? "").trim();
    return filterPattern.test(trimmed) ? trimmed : "";
  };
  return { page, action: clean(input.action), resource: clean(input.resource) };
}

const actorFr = { USER: "Utilisateur", SERVICE: "Service", SYSTEM: "Système" } as const;
const actorAr = { USER: "مستخدم", SERVICE: "خدمة", SYSTEM: "النظام" } as const;

export function auditActorLabel(actor: AuditEventRow["actor_type"], locale: Locale) {
  return locale === "ar" ? actorAr[actor] : actorFr[actor];
}

/** `client.compliance.decided` → « Client · compliance · decided » lisible sans code brut. */
export function auditActionLabel(action: string) {
  return action
    .split(/[._:]+/)
    .filter(Boolean)
    .map((part, index) => (index === 0 ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part.toLowerCase()))
    .join(" · ");
}

export function auditResourceLabel(resourceType: string) {
  const words = resourceType.replace(/[_-]+/g, " ").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function auditPageHref(locale: Locale, query: AuditQuery, page: number) {
  const params = new URLSearchParams();
  if (query.action) params.set("action", query.action);
  if (query.resource) params.set("resource", query.resource);
  if (page > 1) params.set("page", String(page));
  const suffix = params.toString();
  return `/${locale}/administration/audit${suffix ? `?${suffix}` : ""}`;
}
