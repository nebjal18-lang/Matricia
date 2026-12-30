import { toHomeProgress, type HomeProgress } from "@/modules/client/data/home/extras-model";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

/** Above this many rows the curve would be cut short: it is hidden instead of drawn wrong. */
const ACTIVITY_ROW_LIMIT = 1000;

/** Requests received, offers sent and missions won, month after month, from their real dates. */
export async function loadProviderHomeActivity(organizationId: string, now: string): Promise<HomeProgress> {
  try {
    const client = await getSupabaseServerClient();
    const [requests, offers, missions] = await Promise.all([
      client.from("rfq_providers").select("invited_at").eq("provider_organization_id", organizationId).limit(ACTIVITY_ROW_LIMIT),
      client.from("quotes").select("created_at").eq("provider_organization_id", organizationId).neq("status", "DRAFT").limit(ACTIVITY_ROW_LIMIT),
      client.from("missions").select("created_at").eq("provider_organization_id", organizationId).limit(ACTIVITY_ROW_LIMIT),
    ]);
    if ([requests, offers, missions].some((result) => result.error || !result.data || result.data.length >= ACTIVITY_ROW_LIMIT)) return { status: "unavailable" };
    return toHomeProgress({
      now,
      requests: (requests.data ?? []).map((row) => String(row.invited_at)),
      offers: (offers.data ?? []).map((row) => String(row.created_at)),
      missions: (missions.data ?? []).map((row) => String(row.created_at)),
    });
  } catch {
    return { status: "unavailable" };
  }
}
