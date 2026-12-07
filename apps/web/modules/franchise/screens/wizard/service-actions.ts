"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { buildServiceCommand } from "@/modules/franchise/data/wizard/service-command";
import { createFranchiseServiceAction } from "@/modules/franchise/screens/library/actions";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

export type ServiceWizardState =
  | { status: "idle" }
  | { status: "created"; serviceId: string }
  | { status: "error"; reason: "VALIDATION" | "INCOMPLETE" | "UNAUTHENTICATED" | "FORBIDDEN" | "MANDATE_REQUIRED" | "CONFLICT" | "LOCKED" | "UNAVAILABLE" };

const input = z.object({
  uiLocale: z.string(),
  libraryId: z.string().uuid(),
  franchiseId: z.string().uuid(),
  idempotencyKey: z.string().uuid(),
  payload: z.string().max(262_144),
  draftId: z.union([z.literal(""), z.string().uuid()]),
  rowVersion: z.union([z.literal(""), z.coerce.number().int().positive()]),
});

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

/**
 * Final step of the service assistant: re-checks the assistant rules, then calls the
 * governed service creation (mandate, subcategory, idempotency and audit stay there).
 */
export async function submitServiceWizard(_: ServiceWizardState, form: FormData): Promise<ServiceWizardState> {
  const parsed = input.safeParse({
    uiLocale: text(form, "uiLocale"), libraryId: text(form, "libraryId"), franchiseId: text(form, "franchiseId"),
    idempotencyKey: text(form, "idempotencyKey"), payload: text(form, "payload"), draftId: text(form, "draftId"), rowVersion: text(form, "rowVersion"),
  });
  if (!parsed.success || !isLocale(parsed.data.uiLocale)) return { status: "error", reason: "VALIDATION" };
  let payload: unknown;
  try { payload = JSON.parse(parsed.data.payload); } catch { return { status: "error", reason: "VALIDATION" }; }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return { status: "error", reason: "VALIDATION" };
  const command = buildServiceCommand(payload as Record<string, unknown>, {
    locale: parsed.data.uiLocale,
    libraryId: parsed.data.libraryId,
    franchiseId: parsed.data.franchiseId,
    idempotencyKey: parsed.data.idempotencyKey,
    correlationId: randomUUID(),
    codeSuffix: parsed.data.idempotencyKey.replace(/-/gu, "").slice(0, 8),
  });
  if (command.status === "blocked") return { status: "error", reason: command.reason };
  const governed = new FormData();
  for (const [key, value] of Object.entries(command.fields)) governed.set(key, value);
  const result = await createFranchiseServiceAction({ status: "idle" }, governed);
  if (result.status === "error") return { status: "error", reason: result.reason };
  if (result.status !== "success") return { status: "error", reason: "UNAVAILABLE" };
  if (parsed.data.draftId && parsed.data.rowVersion !== "") {
    const client = await getSupabaseServerClient();
    // Best effort: the service exists either way, and an open draft can still be discarded.
    await client.rpc("close_franchise_wizard_draft_v1", { p_draft_id: parsed.data.draftId, p_row_version: parsed.data.rowVersion, p_outcome: "COMPLETED" });
  }
  return { status: "created", serviceId: result.serviceId };
}
