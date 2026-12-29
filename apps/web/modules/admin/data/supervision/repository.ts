import { loadTestAccounts } from "@/modules/shared/lib/load-test-accounts";
import { classifyAuthReadFailure } from "@/modules/shared/lib/auth/read-failure";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { getServerAuthUser, getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import {
  buildDemoOrganizationFiche,
  canApplyAdminDemoSupervision,
  isDemoRegionalOrganizationId,
  replaceWithDemoSupervisionDashboard,
} from "@/modules/admin/data/spaces/demo-supervision";
import { ficheSchema, supervisionSchema, type AdminOrganizationFiche, type AdminSupervisionDashboard, type AdminSupervisionResult } from "./types";
import { supervisionChartSeries } from "./series";

export type { AdminOrganizationFiche, AdminSupervisionDashboard, AdminSupervisionResult };
export { supervisionChartSeries };

const uuid = z.string().uuid();

function rpcFailure(code?: string): "UNAUTHENTICATED" | "FORBIDDEN" | "UNAVAILABLE" {
  if (["PT401", "PGRST301", "PGRST302", "PGRST303"].includes(code ?? "")) return "UNAUTHENTICATED";
  return code === "42501" ? "FORBIDDEN" : "UNAVAILABLE";
}

/** Démo ON : remplace entièrement le snapshot supervision (propre, organisée). Démo OFF : DB seule. */
function withDemoSupervision(value: AdminSupervisionDashboard): AdminSupervisionDashboard {
  if (!canApplyAdminDemoSupervision()) return value;
  return replaceWithDemoSupervisionDashboard(value);
}

/** Largest page the SQL projection accepts; the full read needs the fewest round trips. */
const SUPERVISION_PAGE_SIZE = 500;

/**
 * The paged read returns every row whatever the caller limit, so one request
 * shares a single read between the admin shell (hub counters) and the page.
 */
export function loadAdminSupervisionDashboard(limit = 50, consistent = false): Promise<AdminSupervisionResult<AdminSupervisionDashboard>> {
  void limit;
  return consistent ? loadConsistentSupervision() : loadPagedSupervision();
}

const loadConsistentSupervision = cache(() => readAdminSupervisionDashboard(true));
const loadPagedSupervision = cache(() => readAdminSupervisionDashboard(false));

async function readAdminSupervisionDashboard(consistent: boolean): Promise<AdminSupervisionResult<AdminSupervisionDashboard>> {
  try {
    const [client, authResult] = await Promise.all([getSupabaseServerClient(), getServerAuthUser()]);
    const { data: auth, error: authError } = authResult;
    if (authError) return { status: "error", reason: classifyAuthReadFailure(authError) ?? "UNAVAILABLE" };
    if (!auth.user) return { status: "error", reason: "UNAUTHENTICATED" };
    if (consistent) {
      const response = await client.rpc("get_admin_supervision_snapshot_v1");
      if (response.error) return { status: "error", reason: rpcFailure(response.error.code) };
      const parsed = supervisionSchema.safeParse(response.data);
      return parsed.success
        ? { status: "success", value: { ...withDemoSupervision(parsed.data), testAccounts: await loadTestAccounts() } }
        : { status: "error", reason: "INVALID_RESPONSE" };
    }
    // Read each projection in bounded server pages; never compute totals from a
    // silently truncated 100-row snapshot. Detail readers remain separate.
    const pageSize = SUPERVISION_PAGE_SIZE;
    let offset = 0;
    let result: AdminSupervisionDashboard | null = null;
    while (true) {
      const response = await client.rpc("list_admin_supervision_page_v1", { p_limit: pageSize, p_offset: offset });
      if (response.error) return { status: "error", reason: rpcFailure(response.error.code) };
      const parsed = supervisionSchema.safeParse(response.data);
      if (!parsed.success) return { status: "error", reason: "INVALID_RESPONSE" };
      const page = parsed.data;
      if (!result) result = page;
      else {
        for (const [key, value] of Object.entries(page)) {
          if (Array.isArray(value)) (result as Record<string, unknown>)[key] = [...((result as Record<string, unknown>)[key] as unknown[] ?? []), ...value];
          else if (key === "work_enrichment") result.work_enrichment = { ...result.work_enrichment, ...page.work_enrichment };
        }
      }
      if (!Object.values(page).some((value) => Array.isArray(value) && value.length >= pageSize)) break;
      offset += pageSize;
    }
    return { status: "success", value: { ...withDemoSupervision(result), testAccounts: await loadTestAccounts() } };
  } catch (error) {
    unstable_rethrow(error);
    return { status: "error", reason: "UNAVAILABLE" };
  }
}

export async function loadAdminOrganizationFiche(organizationId: string): Promise<AdminSupervisionResult<AdminOrganizationFiche>> {
  const id = uuid.safeParse(organizationId);
  if (!id.success) return { status: "error", reason: "NOT_FOUND" };
  try {
    const [client, authResult] = await Promise.all([getSupabaseServerClient(), getServerAuthUser()]);
    const { data: auth, error: authError } = authResult;
    if (authError) return { status: "error", reason: classifyAuthReadFailure(authError) ?? "UNAVAILABLE" };
    if (!auth.user) return { status: "error", reason: "UNAUTHENTICATED" };
    // Démo ON + org régionale : fiche identité complète (pas de « à compléter »).
    if (canApplyAdminDemoSupervision() && isDemoRegionalOrganizationId(id.data)) {
      const demo = buildDemoOrganizationFiche(id.data);
      if (demo) return { status: "success", value: demo };
    }
    const response = await client.rpc("get_admin_organization_fiche", { p_organization_id: id.data });
    if (response.error) {
      if (response.error.code === "P0002") {
        const demo = canApplyAdminDemoSupervision() ? buildDemoOrganizationFiche(id.data) : null;
        return demo ? { status: "success", value: demo } : { status: "error", reason: "NOT_FOUND" };
      }
      return { status: "error", reason: rpcFailure(response.error.code) };
    }
    const parsed = ficheSchema.safeParse(response.data);
    if (parsed.success) return { status: "success", value: parsed.data };
    const demo = canApplyAdminDemoSupervision() ? buildDemoOrganizationFiche(id.data) : null;
    return demo ? { status: "success", value: demo } : { status: "error", reason: "INVALID_RESPONSE" };
  } catch (error) {
    unstable_rethrow(error);
    return { status: "error", reason: "UNAVAILABLE" };
  }
}
