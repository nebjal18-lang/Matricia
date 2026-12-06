import "server-only";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { AUDIT_PAGE_SIZE, auditEventRowSchema, type AuditEventRow, type AuditQuery } from "./model";

export type AuditLoadResult =
  | { status: "success"; rows: AuditEventRow[]; hasMore: boolean }
  | { status: "error"; reason: "FORBIDDEN" | "UNAVAILABLE" | "INVALID_RESPONSE" };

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
      .select("id,organization_id,actor_type,action,resource_type,resource_id,occurred_at")
      .order("occurred_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + AUDIT_PAGE_SIZE);
    if (query.action) request = request.ilike("action", `%${query.action}%`);
    if (query.resource) request = request.ilike("resource_type", `%${query.resource}%`);
    const { data, error } = await request;
    if (error) return { status: "error", reason: error.code === "42501" ? "FORBIDDEN" : "UNAVAILABLE" };
    const parsed = z.array(auditEventRowSchema).safeParse(data ?? []);
    if (!parsed.success) return { status: "error", reason: "INVALID_RESPONSE" };
    return { status: "success", rows: parsed.data.slice(0, AUDIT_PAGE_SIZE), hasMore: parsed.data.length > AUDIT_PAGE_SIZE };
  } catch {
    return { status: "error", reason: "UNAVAILABLE" };
  }
}
