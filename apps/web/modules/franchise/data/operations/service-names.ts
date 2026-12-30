import { z } from "zod";
import type { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

export type FranchiseServiceNames = Record<string, { fr: string; ar: string }>;

const versions = z.array(z.object({ code: z.string().nullable(), name_fr: z.string(), name_ar: z.string().nullable() }));

/**
 * Names of the mandated services by code, so that screens show a name instead of a technical code.
 * A display aid only: when it cannot be read the screens keep the code, the supervision data stay valid.
 */
export async function loadFranchiseServiceNames(
  client: Awaited<ReturnType<typeof getSupabaseServerClient>>,
  libraryId: string,
): Promise<FranchiseServiceNames> {
  try {
    const { data, error } = await client
      .from("catalog_service_versions")
      .select("code,name_fr,name_ar")
      .eq("library_id", libraryId)
      .order("version", { ascending: true })
      .range(0, 999);
    const parsed = error ? null : versions.safeParse(data);
    if (!parsed?.success) return {};
    // The latest version read wins.
    return Object.fromEntries(parsed.data.flatMap((row) => (row.code ? [[row.code, { fr: row.name_fr, ar: row.name_ar ?? row.name_fr }] as const] : [])));
  } catch {
    return {};
  }
}
