"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { WIZARD_KINDS } from "@/modules/franchise/data/wizard/wizard-engine";

export type WizardActionState =
  | { status: "idle" }
  | { status: "saved"; draftId: string; rowVersion: number; stepIndex: number }
  | { status: "closed"; outcome: "COMPLETED" | "DISCARDED" }
  | { status: "error"; reason: "VALIDATION" | "UNAUTHENTICATED" | "FORBIDDEN" | "CONFLICT" | "FAILED" };

const saveInput = z.object({
  uiLocale: z.string(),
  franchiseId: z.string().uuid(),
  kind: z.enum(WIZARD_KINDS),
  stepIndex: z.coerce.number().int().min(0).max(19),
  rowVersion: z.union([z.literal(""), z.coerce.number().int().positive()]),
  payload: z.string().max(262_144),
});
const saveResponse = z.object({ id: z.string().uuid(), row_version: z.number().int().positive(), step_index: z.number().int() });
const closeInput = z.object({ uiLocale: z.string(), draftId: z.string().uuid(), rowVersion: z.coerce.number().int().positive(), outcome: z.enum(["COMPLETED", "DISCARDED"]) });

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

function mapError(error: { code?: string; message?: string }): WizardActionState {
  if (error.code === "42501" || /DENIED/u.test(error.message ?? "")) return { status: "error", reason: "FORBIDDEN" };
  if (error.code === "40001" || /CONFLICT/u.test(error.message ?? "")) return { status: "error", reason: "CONFLICT" };
  if (error.code === "22023") return { status: "error", reason: "VALIDATION" };
  return { status: "error", reason: "FAILED" };
}

/** Saves the caller's draft for one assistant; the database enforces ownership and franchise scope. */
export async function saveWizardDraft(_: WizardActionState, form: FormData): Promise<WizardActionState> {
  const parsed = saveInput.safeParse({ uiLocale: text(form, "uiLocale"), franchiseId: text(form, "franchiseId"), kind: text(form, "kind"), stepIndex: text(form, "stepIndex"), rowVersion: text(form, "rowVersion"), payload: text(form, "payload") });
  if (!parsed.success || !isLocale(parsed.data.uiLocale)) return { status: "error", reason: "VALIDATION" };
  let payload: unknown;
  try { payload = JSON.parse(parsed.data.payload); } catch { return { status: "error", reason: "VALIDATION" }; }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return { status: "error", reason: "VALIDATION" };
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { status: "error", reason: "UNAUTHENTICATED" };
  const result = await client.rpc("save_franchise_wizard_draft_v1", {
    p_franchise_id: parsed.data.franchiseId,
    p_wizard_kind: parsed.data.kind,
    p_step_index: parsed.data.stepIndex,
    p_payload: payload,
    p_row_version: parsed.data.rowVersion === "" ? null : parsed.data.rowVersion,
  });
  if (result.error) return mapError(result.error);
  const response = saveResponse.safeParse(result.data);
  if (!response.success) return { status: "error", reason: "FAILED" };
  revalidatePath(`/${parsed.data.uiLocale}/franchise/accueil`);
  return { status: "saved", draftId: response.data.id, rowVersion: response.data.row_version, stepIndex: response.data.step_index };
}

/** Discards the draft, or marks it completed once the governed command succeeded. */
export async function closeWizardDraft(_: WizardActionState, form: FormData): Promise<WizardActionState> {
  const parsed = closeInput.safeParse({ uiLocale: text(form, "uiLocale"), draftId: text(form, "draftId"), rowVersion: text(form, "rowVersion"), outcome: text(form, "outcome") });
  if (!parsed.success || !isLocale(parsed.data.uiLocale)) return { status: "error", reason: "VALIDATION" };
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { status: "error", reason: "UNAUTHENTICATED" };
  const result = await client.rpc("close_franchise_wizard_draft_v1", { p_draft_id: parsed.data.draftId, p_row_version: parsed.data.rowVersion, p_outcome: parsed.data.outcome });
  if (result.error) return mapError(result.error);
  revalidatePath(`/${parsed.data.uiLocale}/franchise/accueil`);
  return { status: "closed", outcome: parsed.data.outcome };
}
