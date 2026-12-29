import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { quickAvailabilityStatuses, type QuickAvailabilityStatus } from "./quick";

const rowsSchema = z.array(z.object({ capacity_status: z.enum(quickAvailabilityStatuses), effective_from: z.string(), effective_until: z.string().nullable() }));

/**
 * Organization-wide availability, i.e. the last capacity version without service that is in force now.
 * This is the status the matching profile uses. Null when never declared or unreadable.
 */
export async function loadProviderGlobalAvailability(organizationId: string | null | undefined): Promise<QuickAvailabilityStatus | null> {
  if (!organizationId) return null;
  try {
    const client = await getSupabaseServerClient();
    const result = await client
      .from("provider_capacity_versions")
      .select("capacity_status,effective_from,effective_until")
      .eq("provider_organization_id", organizationId)
      .is("service_id", null)
      .order("version_number", { ascending: false })
      .limit(20);
    if (result.error) return null;
    const parsed = rowsSchema.safeParse(result.data ?? []);
    if (!parsed.success) return null;
    const now = Date.now();
    const current = parsed.data.find((row) => Date.parse(row.effective_from) <= now && (row.effective_until === null || Date.parse(row.effective_until) > now));
    return current?.capacity_status ?? null;
  } catch {
    return null;
  }
}
