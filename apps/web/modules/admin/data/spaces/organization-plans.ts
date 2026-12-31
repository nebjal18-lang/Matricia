import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const planRow = z.object({
  organization_id: z.string().uuid(),
  status: z.string(),
  subscription_plan_versions: z
    .object({
      subscription_plans: z.object({ code: z.string().min(1) }).nullable().optional(),
    })
    .nullable()
    .optional(),
});

const PLAN_LOOKUP_CHUNK_SIZE = 100;

/** Current plan of each organization. Null when a read fails: « no plan » is only said when the list was read. */
export async function loadOrganizationPlanCodes(organizationIds: readonly string[]): Promise<Map<string, string> | null> {
  const unique = [...new Set(organizationIds.filter(Boolean))];
  const out = new Map<string, string>();
  if (!unique.length) return out;
  try {
    const client = await getSupabaseServerClient();
    // 500 UUIDs in one `.in()` make a ~20 KB URL that proxies reject; small parallel chunks keep it valid and fast.
    const chunks: string[][] = [];
    for (let index = 0; index < unique.length; index += PLAN_LOOKUP_CHUNK_SIZE) chunks.push(unique.slice(index, index + PLAN_LOOKUP_CHUNK_SIZE));
    const responses = await Promise.all(chunks.map((ids) => client
      .from("subscriptions")
      // A subscription points to two plan versions (current and pending): name the current one.
      .select("organization_id,status,subscription_plan_versions!subscriptions_plan_version_id_fkey(subscription_plans(code))")
      .in("organization_id", ids)
      .in("status", ["ACTIVE", "TRIAL_ACTIVE", "PAST_DUE"])));
    if (responses.some((response) => response.error || !response.data)) return null;
    const rows = responses.flatMap((response) => response.data ?? []);
    for (const raw of rows) {
      const parsed = planRow.safeParse(raw);
      if (!parsed.success) continue;
      const code = parsed.data.subscription_plan_versions?.subscription_plans?.code?.trim().toUpperCase();
      if (code) {
        out.set(parsed.data.organization_id, code);
        continue;
      }
      if (parsed.data.status === "TRIAL_ACTIVE" && !out.has(parsed.data.organization_id)) {
        out.set(parsed.data.organization_id, "TRIAL");
      }
    }
  } catch {
    return null;
  }
  return out;
}
