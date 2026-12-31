import { loadTestAccounts } from "@/modules/shared/lib/load-test-accounts";
import { classifyAuthReadFailure } from "@/modules/shared/lib/auth/read-failure";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { getServerAuthUser,getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import {
buildDemoOrganizationFiche,
canApplyAdminDemoSupervision,
isDemoRegionalOrganizationId,
replaceWithDemoSupervisionDashboard,
} from "@/modules/admin/data/spaces/demo-supervision";
import { ficheSchema,supervisionSchema,type AdminOrganizationFiche,type AdminSupervisionDashboard,type AdminSupervisionResult } from "./types";
import { guardUnreadSections,SUPERVISION_SECTIONS,type SupervisionSection } from "./sections";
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
/** Pages read at the same time: enough to cut the wait, few enough to leave connections to the others. */
const PARALLEL_PAGES = 4;

type SupervisionOptions = {
  /** One transaction for every page of the read: exports only. */
  consistent?: boolean;
  /** `false` returns the database rows even when the local demo mode is on. */
  withDemo?: boolean;
  /** The parts the page shows. Everything when left out. */
  sections?: readonly SupervisionSection[];
  /** The section whose rows also say which other dossiers they belong to. */
  linked?: SupervisionSection;
};

/**
 * Reads every row of the sections asked for. Two callers that ask for the same sections share one read per request
 * (the admin shell and the page). When the local demo replaces the rows, only the right to read is checked.
 */
export async function loadAdminSupervisionDashboard({ consistent = false, withDemo = true, sections = SUPERVISION_SECTIONS, linked }: SupervisionOptions = {}): Promise<AdminSupervisionResult<AdminSupervisionDashboard>> {
  const demo = withDemo && canApplyAdminDemoSupervision();
  const read = demo ? (["work_enrichment"] as const) : SUPERVISION_SECTIONS.filter((section) => sections.includes(section));
  const result = await (consistent ? loadConsistentSupervision() : loadPagedSupervision(read.join(","), demo ? undefined : linked));
  if (result.status === "error") return result;
  if (demo) return { status: "success", value: { ...withDemoSupervision(result.value), testAccounts: result.value.testAccounts } };
  return consistent || read.length === SUPERVISION_SECTIONS.length ? result : { status: "success", value: guardUnreadSections(result.value, read) };
}

const loadConsistentSupervision = cache(() => readAdminSupervisionDashboard(true, SUPERVISION_SECTIONS.join(",")));
const loadPagedSupervision = cache((sections: string, linked?: SupervisionSection) => readAdminSupervisionDashboard(false, sections, linked));

async function readAdminSupervisionDashboard(consistent: boolean, sections: string, linked?: SupervisionSection): Promise<AdminSupervisionResult<AdminSupervisionDashboard>> {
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
        ? { status: "success", value: { ...parsed.data, testAccounts: await loadTestAccounts() } }
        : { status: "error", reason: "INVALID_RESPONSE" };
    }
    // Every page of the sections asked for: totals never come from a silently truncated list.
    // The first page says how many rows the longest section holds; the others are then read together.
    const readPage = async (offset: number): Promise<AdminSupervisionResult<{ page: AdminSupervisionDashboard; total: number }>> => {
      const response = await client.rpc("list_admin_supervision_sections_v1", { p_sections: sections.split(","), p_limit: SUPERVISION_PAGE_SIZE, p_offset: offset, ...(linked ? { p_linked: linked } : {}) });
      if (response.error) return { status: "error", reason: rpcFailure(response.error.code) };
      const page = supervisionSchema.safeParse(response.data);
      const total = z.object({ largest_total: z.number().int().nonnegative() }).safeParse(response.data);
      return page.success && total.success ? { status: "success", value: { page: page.data, total: total.data.largest_total } } : { status: "error", reason: "INVALID_RESPONSE" };
    };
    const [first, testAccounts] = await Promise.all([readPage(0), loadTestAccounts()]);
    if (first.status === "error") return first;
    const result: AdminSupervisionDashboard = { ...first.value.page };
    const offsets: number[] = [];
    for (let offset = SUPERVISION_PAGE_SIZE; offset < first.value.total; offset += SUPERVISION_PAGE_SIZE) offsets.push(offset);
    for (let start = 0; start < offsets.length; start += PARALLEL_PAGES) {
      for (const next of await Promise.all(offsets.slice(start, start + PARALLEL_PAGES).map(readPage))) {
        if (next.status === "error") return next;
        for (const [key, value] of Object.entries(next.value.page)) {
          if (Array.isArray(value)) (result as Record<string, unknown>)[key] = [...((result as Record<string, unknown>)[key] as unknown[] ?? []), ...value];
          else if (key === "work_enrichment") result.work_enrichment = { ...result.work_enrichment, ...next.value.page.work_enrichment };
        }
      }
    }
    return { status: "success", value: { ...result, testAccounts } };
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
