import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const row = z.object({ contract_version_id: z.string().uuid(), available: z.boolean() });

/**
 * Contract versions whose unsigned source document can be produced.
 * Returns null when availability cannot be read: callers then keep the links,
 * and the download endpoint still explains any refusal.
 */
export async function loadContractSourceAvailability(versionIds: readonly string[]): Promise<ReadonlySet<string> | null> {
  const ids = [...new Set(versionIds)].slice(0, 200);
  if (!ids.length) return new Set();
  const client = await getSupabaseServerClient();
  const result = await client.rpc("contract_signature_source_availability_v1", { p_contract_version_ids: ids });
  if (result.error) return null;
  const rows = z.array(row).safeParse(result.data);
  if (!rows.success) return null;
  return new Set(rows.data.filter((item) => item.available).map((item) => item.contract_version_id));
}
