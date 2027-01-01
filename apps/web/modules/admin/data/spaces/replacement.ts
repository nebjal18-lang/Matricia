import "server-only";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const minor = z.union([z.string(), z.number()]).transform(String);
const reassignmentSchema = z.object({ id: z.string().uuid(), status: z.string(), original_cost_minor: minor, proposed_cost_minor: minor.nullable(), currency: z.string(), row_version: z.number().int().positive(), proposed_provider_organization_id: z.string().uuid().nullable() });
const caseSchema = z.object({ status: z.string(), appeal_due_at: z.string().nullable(), client_organization_id: z.string().uuid() });
const candidateSchema = z.object({ candidates: z.array(z.object({ organization_id: z.string().uuid(), display_name: z.string() })) });
const quoteSchema = z.object({ id: z.string().uuid(), provider_organization_id: z.string().uuid(), total_minor: minor, currency: z.string(), valid_until: z.string().nullable() });
const missionSchema = z.object({ id: z.string().uuid(), contract_id: z.string().uuid(), created_at: z.string(), contracts: z.object({ status: z.string() }) });

export type ReplacementCandidate = { id: string; name: string };
export type ReplacementQuote = { id: string; providerId: string; totalMinor: string; currency: string };
export type ReplacementMission = { id: string; contractId: string; createdAt: string };
export type Replacement = {
  id: string;
  status: string;
  rowVersion: number;
  originalCostMinor: string;
  proposedCostMinor: string | null;
  currency: string;
  /** The appeal period is over, or no decision can be appealed any more. */
  appealClosed: boolean;
  appealDueAt: string | null;
  candidates: ReplacementCandidate[];
  quotes: ReplacementQuote[];
  /** Missions already signed between the client and the replacement. */
  missions: ReplacementMission[];
};
export type ReplacementRead = { status: "none" } | { status: "error" } | { status: "ready"; value: Replacement };

/** The replacement of a provider after a confirmed non-conformity. Read with the reader's own rights. */
export async function loadReplacement(caseId: string, now = Date.now()): Promise<ReplacementRead> {
  if (!z.string().uuid().safeParse(caseId).success) return { status: "none" };
  const client = await getSupabaseServerClient();
  const [reassignmentRead, caseRead] = await Promise.all([
    client.from("mission_reassignments").select("id,status,original_cost_minor,proposed_cost_minor,currency,row_version,proposed_provider_organization_id").eq("dispute_case_id", caseId).order("reassignment_number", { ascending: false }).limit(1).maybeSingle(),
    client.from("dispute_cases").select("status,appeal_due_at,client_organization_id").eq("id", caseId).maybeSingle(),
  ]);
  if (reassignmentRead.error || caseRead.error) return { status: "error" };
  if (!reassignmentRead.data || !caseRead.data) return { status: "none" };
  const reassignment = reassignmentSchema.safeParse(reassignmentRead.data), dispute = caseSchema.safeParse(caseRead.data);
  if (!reassignment.success || !dispute.success) return { status: "error" };
  const { data: item } = reassignment;
  const base = {
    id: item.id, status: item.status, rowVersion: item.row_version, originalCostMinor: item.original_cost_minor, proposedCostMinor: item.proposed_cost_minor, currency: item.currency,
    appealClosed: dispute.data.status !== "APPEALED" && (dispute.data.status !== "DECIDED" || (dispute.data.appeal_due_at !== null && Date.parse(dispute.data.appeal_due_at) < now)),
    appealDueAt: dispute.data.appeal_due_at,
  };
  if (item.status === "OPEN") {
    const read = await client.rpc("list_dispute_reassignment_candidates", { p_reassignment_id: item.id, p_limit: 30 });
    const parsed = candidateSchema.safeParse(read.data);
    if (read.error || !parsed.success) return { status: "error" };
    const candidates = parsed.data.candidates.map((row) => ({ id: row.organization_id, name: row.display_name }));
    if (!candidates.length) return { status: "ready", value: { ...base, candidates, quotes: [], missions: [] } };
    const quotesRead = await client.from("quote_versions").select("id,provider_organization_id,total_minor,currency,valid_until,quotes!quote_versions_quote_id_fkey!inner(rfqs!inner(service_requests!inner(client_organization_id)))").in("provider_organization_id", candidates.map((row) => row.id)).eq("quotes.rfqs.service_requests.client_organization_id", dispute.data.client_organization_id).not("submitted_at", "is", null).order("submitted_at", { ascending: false }).limit(60);
    const quotes = z.array(quoteSchema).safeParse(quotesRead.data);
    if (quotesRead.error || !quotes.success) return { status: "error" };
    return { status: "ready", value: { ...base, candidates, missions: [], quotes: quotes.data.filter((row) => row.currency === item.currency && (!row.valid_until || Date.parse(row.valid_until) >= now)).map((row) => ({ id: row.id, providerId: row.provider_organization_id, totalMinor: row.total_minor, currency: row.currency })) } };
  }
  if (item.status === "APPROVED" && item.proposed_provider_organization_id) {
    const missionsRead = await client.from("missions").select("id,contract_id,created_at,contracts!inner(status)").eq("client_organization_id", dispute.data.client_organization_id).eq("provider_organization_id", item.proposed_provider_organization_id).in("contracts.status", ["ACTIVE", "AMENDED"]).neq("status", "CANCELLED").order("created_at", { ascending: false }).limit(30);
    const missions = z.array(missionSchema).safeParse(missionsRead.data);
    if (missionsRead.error || !missions.success) return { status: "error" };
    return { status: "ready", value: { ...base, candidates: [], quotes: [], missions: missions.data.map((row) => ({ id: row.id, contractId: row.contract_id, createdAt: row.created_at })) } };
  }
  return { status: "ready", value: { ...base, candidates: [], quotes: [], missions: [] } };
}
