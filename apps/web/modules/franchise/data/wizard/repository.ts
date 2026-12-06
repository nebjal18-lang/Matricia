import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { isWizardKind, type WizardKind, type WizardPayload } from "./wizard-engine";

export type WizardDraft = {
  id: string;
  franchiseId: string;
  kind: WizardKind;
  stepIndex: number;
  payload: WizardPayload;
  rowVersion: number;
  updatedAt: string;
};

export type WizardDraftsResult = { status: "success"; drafts: WizardDraft[] } | { status: "error"; reason: "UNAUTHENTICATED" | "QUERY_FAILED" };

const row = z.object({
  id: z.string().uuid(),
  franchise_id: z.string().uuid(),
  wizard_kind: z.string(),
  step_index: z.number().int().min(0).max(19),
  payload: z.record(z.string(), z.unknown()),
  row_version: z.number().int().positive(),
  updated_at: z.string(),
});

/** Open drafts of the signed-in user for one franchise (RLS returns only the caller's own). */
export async function loadFranchiseWizardDrafts(franchiseId: string): Promise<WizardDraftsResult> {
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { status: "error", reason: "UNAUTHENTICATED" };
  const result = await client
    .from("franchise_wizard_drafts")
    .select("id,franchise_id,wizard_kind,step_index,payload,row_version,updated_at")
    .eq("franchise_id", franchiseId)
    .order("updated_at", { ascending: false })
    .limit(20);
  if (result.error) return { status: "error", reason: "QUERY_FAILED" };
  const parsed = z.array(row).safeParse(result.data);
  if (!parsed.success) return { status: "error", reason: "QUERY_FAILED" };
  return {
    status: "success",
    drafts: parsed.data.flatMap((item) => isWizardKind(item.wizard_kind) ? [{
      id: item.id,
      franchiseId: item.franchise_id,
      kind: item.wizard_kind,
      stepIndex: item.step_index,
      payload: item.payload,
      rowVersion: item.row_version,
      updatedAt: item.updated_at,
    }] : []),
  };
}
