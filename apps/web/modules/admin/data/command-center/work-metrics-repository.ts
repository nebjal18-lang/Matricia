import "server-only";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { computeWorkMetrics, workMetricRowSchema, type WorkMetrics } from "./work-metrics";

export type WorkMetricsResult = { status: "success"; metrics: WorkMetrics; truncated: boolean } | { status: "error" };

const ROW_LIMIT = 5000;

/**
 * Lecture des dates de traitement des dossiers sur 8 semaines.
 * La RLS `admin_work_scoped_read` limite les lignes aux files que le rôle peut voir.
 */
export async function loadAdminWorkMetrics(now: string): Promise<WorkMetricsResult> {
  try {
    const client = await getSupabaseServerClient();
    const since = new Date(now);
    since.setUTCDate(since.getUTCDate() - 8 * 7 - 7);
    const { data, error } = await client
      .from("admin_work_items")
      .select("source_kind,status,due_at,created_at,claimed_at,updated_at")
      .or(`updated_at.gte.${since.toISOString()},status.in.(OPEN,CLAIMED,WAITING_INFORMATION)`)
      .order("updated_at", { ascending: false })
      .limit(ROW_LIMIT + 1);
    if (error) return { status: "error" };
    const parsed = z.array(workMetricRowSchema).safeParse(data ?? []);
    if (!parsed.success) return { status: "error" };
    return { status: "success", metrics: computeWorkMetrics(parsed.data.slice(0, ROW_LIMIT), now), truncated: parsed.data.length > ROW_LIMIT };
  } catch {
    return { status: "error" };
  }
}
