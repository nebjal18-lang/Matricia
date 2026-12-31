import { z } from "zod";
import { actorOrganizationLabel } from "@/modules/admin/data/spaces/actor-presentation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const consoleSchema = z.object({
  requests: z.array(z.object({ id: z.string().uuid(), organization_id: z.string().uuid(), due_at: z.string() })),
  organizations: z.array(z.object({ id: z.string().uuid(), display_name: z.string() })),
});

export type PrivacyRequestName = { name: string; dueAt: string };

/** The delivery and inventory consoles return bare request ids: this gives each one its company and its deadline. */
export function privacyRequestNames(payload: unknown, locale: Locale): Record<string, PrivacyRequestName> {
  const parsed = consoleSchema.safeParse(payload);
  if (!parsed.success) return {};
  const names = new Map(parsed.data.organizations.map((item) => [item.id, actorOrganizationLabel(item.display_name, locale)]));
  return Object.fromEntries(parsed.data.requests.map((item) => [item.id, { name: names.get(item.organization_id) ?? "—", dueAt: item.due_at }]));
}
