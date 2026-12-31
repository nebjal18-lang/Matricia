"use server";
import { z } from "zod";
import { ruleResultNames } from "@/modules/franchise/data/library/rule-names";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const input = z.object({ franchiseId: z.string().uuid(), kind: z.enum(["QUESTION", "RULE"]), search: z.string().trim().max(120), page: z.number().int().positive().max(100000) });
const item = z.object({ id: z.string().uuid(), objectId: z.string().uuid(), code: z.string(), labelFr: z.string(), labelAr: z.string(), answerType: z.string().nullable(), status: z.string(), version: z.number().int() });
export type BankItem = z.infer<typeof item>;

export async function searchFranchiseBank(raw: z.infer<typeof input>): Promise<{ status: "error" } | { status: "success"; items: BankItem[]; total: number; page: number }> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { status: "error" };
  const value = parsed.data;
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { status: "error" };
  const franchise = await client.from("franchises").select("id").eq("id", value.franchiseId).maybeSingle();
  if (franchise.error || !franchise.data) return { status: "error" };
  const result = await client.rpc("franchise_catalog_bank", { p_franchise_id: value.franchiseId, p_kind: value.kind, p_search: value.search, p_page: value.page });
  const response = z.object({ items: z.array(item), total: z.number().int().nonnegative(), page: z.number().int().positive() }).safeParse(result.data);
  if (result.error || !response.success) return { status: "error" };
  if (value.kind !== "RULE" || response.data.items.length === 0) return { status: "success", ...response.data };
  // The bank only knows a rule by its key; people know it by the result it gives.
  const versions = await client.from("question_rule_versions").select("id,actions").in("id", response.data.items.map((entry) => entry.id));
  const actions = z.array(z.object({ id: z.string().uuid(), actions: z.array(z.record(z.string(), z.unknown())) })).safeParse(versions.data);
  if (versions.error || !actions.success) return { status: "success", ...response.data };
  const names = new Map(actions.data.map((entry) => [entry.id, ruleResultNames(entry.actions)]));
  return {
    status: "success",
    ...response.data,
    items: response.data.items.map((entry) => ({ ...entry, labelFr: names.get(entry.id)?.fr ?? entry.labelFr, labelAr: names.get(entry.id)?.ar ?? names.get(entry.id)?.fr ?? entry.labelAr })),
  };
}
