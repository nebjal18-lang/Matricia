import { z } from "zod";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { auditSentences } from "./sentences";
import { auditWords } from "./words";

export const AUDIT_PAGE_SIZE = 25;

export const auditEventRowSchema = z.object({
  id: z.union([z.number(), z.string()]).transform((value) => String(value)),
  organization_id: z.string().uuid().nullable(),
  actor_user_id: z.string().uuid().nullable().optional(),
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

/** `client.compliance.decided` → « Dossier client accepté ou refusé » ; a code without a sentence keeps its translated words. */
export function auditActionLabel(action: string, locale: Locale) {
  return auditSentences[action]?.[locale === "ar" ? 1 : 0] ?? auditWords(action, locale);
}

export function auditResourceLabel(resourceType: string, locale: Locale) {
  return auditWords(resourceType, locale);
}

export function auditPageHref(locale: Locale, query: AuditQuery, page: number) {
  const params = new URLSearchParams();
  if (query.action) params.set("action", query.action);
  if (query.resource) params.set("resource", query.resource);
  if (page > 1) params.set("page", String(page));
  const suffix = params.toString();
  return `/${locale}/administration/audit${suffix ? `?${suffix}` : ""}`;
}
