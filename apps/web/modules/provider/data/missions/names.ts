import { z } from "zod";
import { readRelatedPages } from "@/modules/shared/lib/data/read-pages";
import type { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

type Client = Awaited<ReturnType<typeof getSupabaseServerClient>>;
type Snapshot = Record<string, unknown> | null | undefined;

const services = z.array(z.object({ id: z.string().uuid(), name_fr: z.string(), name_ar: z.string() }));

/** What the client asked for, else the name of the service bought. Null when the contract says neither. */
export function missionNameFromSnapshot(snapshot: Snapshot, serviceNames: ReadonlyMap<string, string>): string | null {
  const description = snapshot?.description, service = snapshot?.service_version_id;
  if (typeof description === "string" && description.trim()) return description.trim();
  return typeof service === "string" ? serviceNames.get(service) ?? null : null;
}

/** Names of the services quoted in these contract snapshots; an unreadable list only removes the names. */
export async function loadSnapshotServiceNames(client: Client, snapshots: readonly Snapshot[], locale: "fr" | "ar"): Promise<Map<string, string>> {
  const ids = [...new Set(snapshots.flatMap((snapshot) => { const id = z.string().uuid().safeParse(snapshot?.service_version_id); return id.success ? [id.data] : []; }))];
  if (ids.length === 0) return new Map();
  const result = await readRelatedPages(ids, (chunk, from, to) => client.from("catalog_service_versions").select("id,name_fr,name_ar").in("id", chunk).order("id").range(from, to));
  const parsed = services.safeParse(result.data);
  return new Map(!result.error && parsed.success ? parsed.data.map((row) => [row.id, locale === "ar" ? row.name_ar : row.name_fr]) : []);
}
