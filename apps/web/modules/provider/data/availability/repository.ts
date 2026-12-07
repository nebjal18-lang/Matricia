import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { quickAvailabilityStatuses, type QuickAvailabilityStatus } from "./quick";

const rowSchema = z.object({ capacity_status: z.enum(quickAvailabilityStatuses) }).nullable();

/**
 * Organization-wide availability, i.e. the last capacity version without service.
 * This is the status the matching profile uses. Null when never declared or unreadable.
 */
export async function loadProviderGlobalAvailability(organizationId: string | null | undefined): Promise<QuickAvailabilityStatus | null> {
  if (!organizationId) return null;
  try {
    const client = await getSupabaseServerClient();
    const result = await client
      .from("provider_capacity_versions")
      .select("capacity_status")
      .eq("provider_organization_id", organizationId)
      .is("service_id", null)
      .order("version_number", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (result.error) return null;
    const parsed = rowSchema.safeParse(result.data ?? null);
    return parsed.success && parsed.data ? parsed.data.capacity_status : null;
  } catch {
    return null;
  }
}
