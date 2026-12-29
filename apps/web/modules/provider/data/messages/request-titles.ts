import { z } from "zod";
import { readRelatedPages } from "@/modules/shared/lib/data/read-pages";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const rfqRow = z.object({ id: z.string().uuid(), request_version_id: z.string().uuid() });
const versionRow = z.object({ id: z.string().uuid(), description: z.string() });

/**
 * Request descriptions by RFQ id, read under the caller's RLS. A missing title is
 * never an error: the caller falls back to the short reference.
 */
export async function loadRequestTitles(rfqIds: readonly string[]): Promise<Record<string, string>> {
  const ids = [...new Set(rfqIds)];
  if (ids.length === 0) return {};
  try {
    const client = await getSupabaseServerClient();
    const rfqResult = await readRelatedPages(ids, (batch, from, to) => client.from("rfqs").select("id,request_version_id").in("id", batch).order("id").range(from, to));
    const rfqs = z.array(rfqRow).safeParse(rfqResult.data);
    if (rfqResult.error || !rfqs.success) return {};
    const versionIds = [...new Set(rfqs.data.map((item) => item.request_version_id))];
    const versionResult = await readRelatedPages(versionIds, (batch, from, to) => client.from("service_request_versions").select("id,description").in("id", batch).order("id").range(from, to));
    const versions = z.array(versionRow).safeParse(versionResult.data);
    if (versionResult.error || !versions.success) return {};
    const descriptions = new Map(versions.data.map((item) => [item.id, item.description.trim()]));
    return Object.fromEntries(rfqs.data.flatMap((item) => {
      const title = descriptions.get(item.request_version_id);
      return title ? [[item.id, title] as const] : [];
    }));
  } catch {
    return {};
  }
}
