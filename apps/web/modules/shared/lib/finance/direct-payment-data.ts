import "server-only";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import type { AllocationCandidate } from "@/modules/shared/ui/direct-payment-forms";
import type { CommissionReceivable,DirectPaymentRow } from "./direct-payment";

type PaymentRecord = {
  id: string; mission_id: string; client_organization_id: string; provider_organization_id: string;
  contractual_amount_minor: number | string; declared_paid_minor: number | string; currency: string; paid_at: string;
  payment_method: string; provider_reference: string; confirmation_status: string; recorded_by: string;
};
const columns = "id,mission_id,client_organization_id,provider_organization_id,contractual_amount_minor,declared_paid_minor,currency,paid_at,payment_method,provider_reference,confirmation_status,recorded_by";

async function organizationNames(ids: string[]): Promise<Map<string, string>> {
  const client = await getSupabaseServerClient();
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const rows = await client.from("organizations").select("id,display_name").in("id", unique);
  return new Map((rows.data ?? []).map((row) => [row.id as string, row.display_name as string]));
}

async function toRows(records: PaymentRecord[], currentUserId: string | null): Promise<DirectPaymentRow[]> {
  if (records.length === 0) return [];
  const client = await getSupabaseServerClient();
  const [decisions, names] = await Promise.all([
    client.from("direct_payment_decisions_v1").select("payment_id,decision,reason").in("payment_id", records.map((record) => record.id)),
    organizationNames(records.flatMap((record) => [record.client_organization_id, record.provider_organization_id])),
  ]);
  const decided = new Map((decisions.data ?? []).map((row) => [row.payment_id as string, row as { decision: "CONFIRMED" | "DISPUTED"; reason: string }]));
  return records.map((record) => {
    const decision = decided.get(record.id);
    return {
      id: record.id, missionId: record.mission_id,
      clientName: names.get(record.client_organization_id) ?? "", providerName: names.get(record.provider_organization_id) ?? "",
      contractualMinor: String(record.contractual_amount_minor), paidMinor: String(record.declared_paid_minor),
      currency: record.currency, paidAt: record.paid_at, method: record.payment_method, reference: record.provider_reference,
      decision: decision?.decision ?? (record.confirmation_status === "CONFIRMED" ? "CONFIRMED" : record.confirmation_status === "DISPUTED" ? "DISPUTED" : "DECLARED"),
      decisionReason: decision?.reason ?? null,
      recordedByCurrentUser: currentUserId !== null && record.recorded_by === currentUserId,
    };
  });
}

export async function loadMissionPayments(missionId: string): Promise<DirectPaymentRow[]> {
  const client = await getSupabaseServerClient();
  const [{ data: auth }, rows] = await Promise.all([
    client.auth.getUser(),
    client.from("direct_client_provider_payments").select(columns).eq("mission_id", missionId).order("paid_at", { ascending: false }).limit(50),
  ]);
  return rows.error ? [] : toRows((rows.data ?? []) as PaymentRecord[], auth.user?.id ?? null);
}

/** Paiements déclarés par les clients du sous-traitant, les plus récents d'abord. */
export async function loadProviderPayments(providerOrganizationId: string): Promise<DirectPaymentRow[]> {
  const client = await getSupabaseServerClient();
  const [{ data: auth }, rows] = await Promise.all([
    client.auth.getUser(),
    client.from("direct_client_provider_payments").select(columns).eq("provider_organization_id", providerOrganizationId).order("paid_at", { ascending: false }).limit(50),
  ]);
  return rows.error ? [] : toRows((rows.data ?? []) as PaymentRecord[], auth.user?.id ?? null);
}

/** File de répartition réservée à la finance ; liste vide si le rôle manque. */
export async function loadAllocationCandidates(): Promise<AllocationCandidate[]> {
  const client = await getSupabaseServerClient();
  const result = await client.rpc("list_commission_allocation_candidates_v1", { p_limit: 50 });
  if (result.error || !Array.isArray(result.data)) return [];
  return (result.data as Array<Record<string, string | null>>).map((row) => ({
    id: row.payment_id as string, missionId: row.mission_id as string,
    clientName: row.client_name ?? "", providerName: row.provider_name ?? "",
    contractualMinor: String(row.contractual_amount_minor), paidMinor: String(row.declared_paid_minor),
    currency: row.currency as string, paidAt: row.paid_at as string, method: row.payment_method as string, reference: row.provider_reference as string,
    decision: "CONFIRMED" as const, decisionReason: null, recordedByCurrentUser: false,
    suggestedFranchiseId: row.suggested_franchise_id ?? null,
    itMission: row.mission_library_code === "IT",
    suggestedPriceMinor: row.suggested_price_ex_tax_minor ?? String(row.declared_paid_minor),
  }));
}

/** Commissions réparties et pas encore encaissées ; null si la lecture échoue, pour ne pas annoncer « rien à encaisser ». */
export async function loadCommissionReceivables(): Promise<CommissionReceivable[] | null> {
  const client = await getSupabaseServerClient();
  const result = await client.rpc("list_mission_commission_receivables_v1", { p_limit: 50 });
  if (result.error || !Array.isArray(result.data)) return null;
  return (result.data as Array<Record<string, string | null>>).map((row) => ({
    allocationId: row.allocation_id as string,
    clientName: row.client_name ?? "", providerName: row.provider_name ?? "", paymentReference: row.payment_reference ?? "",
    commissionMinor: String(row.commission_minor), receivedMinor: String(row.received_minor), outstandingMinor: String(row.outstanding_minor),
    currency: row.currency as string, paidAt: row.paid_at as string,
  }));
}
