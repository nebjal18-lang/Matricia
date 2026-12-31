import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const id = z.string().uuid(), minor = z.union([z.number(), z.string()]).transform(String);
const request = z.object({ id, status: z.string(), row_version: z.number().int().positive(), resource_type: z.string(), resource_id: z.string(), amount_minor: minor.nullable(), currency: z.string().nullable(), requested_at: z.string(), requested_by: id, decided_at: z.string().nullable() });
const campaign = z.object({ id, title_fr: z.string(), title_ar: z.string(), row_version: z.number().int().positive() });
const mission = z.object({ id, created_at: z.string() });
const forecast = z.object({ id, mission_id: id, estimated_commission_minor: minor, currency: z.string(), forecast_period_start: z.string(), forecast_period_end: z.string() });
const payable = z.object({ id, mission_id: id, commission_amount_minor: minor, currency: z.string(), occurred_on: z.string() });

export type ApprovalRequest = z.infer<typeof request> & { title: { fr: string; ar: string } | null };
export type FinanceApprovals = {
  requests: ApprovalRequest[]; campaigns: z.infer<typeof campaign>[]; missions: z.infer<typeof mission>[];
  forecasts: z.infer<typeof forecast>[]; payables: z.infer<typeof payable>[];
};

export async function loadFinanceApprovals(client: SupabaseClient): Promise<FinanceApprovals | null> {
  const answers = await Promise.all([
    client.from("business_approval_requests").select("id,status,row_version,resource_type,resource_id,amount_minor,currency,requested_at,requested_by,decided_at").order("requested_at", { ascending: false }).limit(300),
    client.from("marketing_campaigns").select("id,title_fr,title_ar,row_version").eq("status", "VALIDATED_BY_RULES").order("created_at", { ascending: false }).limit(200),
    client.from("missions").select("id,created_at").in("status", ["ACTIVE", "DELIVERY_SUBMITTED", "ACCEPTANCE_IN_PROGRESS"]).order("created_at", { ascending: false }).limit(200),
    client.from("provider_commission_forecasts").select("id,mission_id,estimated_commission_minor,currency,forecast_period_start,forecast_period_end").order("created_at", { ascending: false }).limit(300),
    client.from("provider_payable_events").select("id,mission_id,commission_amount_minor,currency,occurred_on").eq("event_type", "COMMISSION_ACCRUAL").order("occurred_on", { ascending: false }).limit(300),
  ]);
  const [requests, campaigns, missions, forecasts, payables] = [z.array(request).safeParse(answers[0].data), z.array(campaign).safeParse(answers[1].data), z.array(mission).safeParse(answers[2].data), z.array(forecast).safeParse(answers[3].data), z.array(payable).safeParse(answers[4].data)];
  if (answers.some((answer) => answer.error) || !requests.success || !campaigns.success || !missions.success || !forecasts.success || !payables.success) return null;
  const about = [...new Set(requests.data.filter((row) => row.resource_type === "MARKETING_CAMPAIGN" && id.safeParse(row.resource_id).success).map((row) => row.resource_id))];
  const titles = about.length ? await client.from("marketing_campaigns").select("id,title_fr,title_ar").in("id", about) : { data: [], error: null };
  const named = z.array(campaign.omit({ row_version: true })).safeParse(titles.data);
  const byId = new Map((named.success ? named.data : []).map((row) => [row.id, { fr: row.title_fr, ar: row.title_ar }]));
  return { requests: requests.data.map((row) => ({ ...row, title: byId.get(row.resource_id) ?? null })), campaigns: campaigns.data, missions: missions.data, forecasts: forecasts.data, payables: payables.data };
}
