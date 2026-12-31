import "server-only";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { AUDIT_PAGE_SIZE,auditEventRowSchema,type AuditEventRow,type AuditQuery } from "./model";

export type AuditLoadResult =
  | { status: "success"; rows: AuditEventRow[]; hasMore: boolean; names: Record<string, string> }
  | { status: "error"; reason: "FORBIDDEN" | "UNAVAILABLE" | "INVALID_RESPONSE" };

const organizationSchema = z.array(z.object({ id: z.string(), display_name: z.string().nullable(), legal_name: z.string().nullable() }));

/** Names of the companies quoted on the page. A name the reader may not see stays absent: the row keeps its link. */
async function organizationNames(client: Awaited<ReturnType<typeof getSupabaseServerClient>>, rows: readonly AuditEventRow[]): Promise<Record<string, string>> {
  const ids = [...new Set(rows.flatMap((row) => (row.organization_id ? [row.organization_id] : [])))];
  if (ids.length === 0) return {};
  const { data } = await client.from("organizations").select("id,display_name,legal_name").in("id", ids);
  const parsed = organizationSchema.safeParse(data ?? []);
  if (!parsed.success) return {};
  return Object.fromEntries(parsed.data.flatMap((row) => { const name = row.display_name || row.legal_name; return name ? [[row.id, name]] : []; }));
}

/**
 * Journal d’audit en lecture seule (ADM-040). L’accès est décidé par la RLS
 * `audit_events_central_read` ; aucune métadonnée, IP ni agent utilisateur n’est lue.
 */
export async function loadAdminAuditEvents(query: AuditQuery): Promise<AuditLoadResult> {
  try {
    const client = await getSupabaseServerClient();
    const from = (query.page - 1) * AUDIT_PAGE_SIZE;
    let request = client
      .from("audit_events")
      .select("id,organization_id,actor_user_id,actor_type,action,resource_type,resource_id,occurred_at")
      .order("occurred_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + AUDIT_PAGE_SIZE);
    if (query.action) request = request.ilike("action", `%${query.action}%`);
    if (query.resource) request = request.ilike("resource_type", `%${query.resource}%`);
    const { data, error } = await request;
    if (error) return { status: "error", reason: error.code === "42501" ? "FORBIDDEN" : "UNAVAILABLE" };
    const parsed = z.array(auditEventRowSchema).safeParse(data ?? []);
    if (!parsed.success) return { status: "error", reason: "INVALID_RESPONSE" };
    const rows = parsed.data.slice(0, AUDIT_PAGE_SIZE);
    return { status: "success", rows, hasMore: parsed.data.length > AUDIT_PAGE_SIZE, names: await organizationNames(client, rows) };
  } catch {
    return { status: "error", reason: "UNAVAILABLE" };
  }
}
