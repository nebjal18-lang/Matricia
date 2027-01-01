import { z } from "zod";
import { readAllPages } from "@/modules/shared/lib/data/read-pages";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { loadSnapshotServiceNames,missionNameFromSnapshot } from "@/modules/provider/data/missions/names";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";

/**
 * What the provider's clients still owe, mission by mission.
 *
 * Matricia never issues the client invoice: the provider invoices its client, then
 * declares the receipt (CLIENT_RECEIPT_CONFIRMED), which is the basis of the
 * commission. The amount still to collect is the signed contract price minus the
 * receipts already declared. Amounts stay in minor units (BigInt), never floats.
 */
export type ClientReceivable = {
  missionId: string;
  label: string;
  missionStatus: string;
  currency: string;
  contractedMinor: string;
  receivedMinor: string;
  remainingMinor: string;
  /** The mission is accepted or finished: the client can be invoiced now. */
  billableNow: boolean;
};

export type ReceivableMission = { id: string; label: string; status: string; currency: string; priceMinor: string };
export type DeclaredReceipt = { missionId: string; grossAmountMinor: string };

// Mission statuses (missions_status_check): only a received mission is billed to the client.
const BILLABLE = new Set(["COMPLETED"]);

export function computeClientReceivables(missions: readonly ReceivableMission[], receipts: readonly DeclaredReceipt[]): ClientReceivable[] {
  const received = new Map<string, bigint>();
  for (const receipt of receipts) received.set(receipt.missionId, (received.get(receipt.missionId) ?? 0n) + BigInt(receipt.grossAmountMinor));
  return missions.flatMap((mission) => {
    const contracted = BigInt(mission.priceMinor);
    const paid = received.get(mission.id) ?? 0n;
    const remaining = contracted - paid;
    if (remaining <= 0n) return [];
    return [{
      missionId: mission.id,
      label: mission.label,
      missionStatus: mission.status,
      currency: mission.currency,
      contractedMinor: contracted.toString(),
      receivedMinor: paid.toString(),
      remainingMinor: remaining.toString(),
      billableNow: BILLABLE.has(mission.status),
    }];
  });
}

/** Remaining amounts summed per currency, for the "Mes clients me doivent" figure. */
export function totalReceivables(rows: readonly ClientReceivable[]): Array<{ currency: string; amountMinor: string }> {
  const totals = new Map<string, bigint>();
  for (const row of rows) totals.set(row.currency, (totals.get(row.currency) ?? 0n) + BigInt(row.remainingMinor));
  return [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([currency, amount]) => ({ currency, amountMinor: amount.toString() }));
}

const minor = z.union([z.string().regex(/^-?\d+$/u), z.number().int()]).transform(String);
const missionRow = z.object({
  id: z.string().uuid(),
  status: z.string(),
  contract_versions: z.object({ currency: z.string().regex(/^[A-Z]{3}$/u), price_minor: minor, request_snapshot: z.record(z.string(), z.unknown()) }),
});
const receiptRow = z.object({ mission_id: z.string().uuid(), gross_amount_minor: minor });

export type ClientReceivablesResult = { status: "success"; rows: ClientReceivable[] } | { status: "error" };

export async function loadProviderClientReceivables(organizationId: string, locale: "fr" | "ar"): Promise<ClientReceivablesResult> {
  if (!z.string().uuid().safeParse(organizationId).success) return { status: "error" };
  const client = await getSupabaseServerClient();
  const [missions, receipts] = await Promise.all([
    readAllPages((from, to) => client.from("missions")
      .select("id,status,contract_versions!missions_contract_version_id_fkey(currency,price_minor,request_snapshot)")
      .eq("provider_organization_id", organizationId).not("status", "in", "(PLANNED,CANCELLED)")
      .order("updated_at", { ascending: false }).order("id").range(from, to)),
    readAllPages((from, to) => client.from("provider_payable_events")
      .select("mission_id,gross_amount_minor")
      .eq("provider_organization_id", organizationId).eq("event_type", "CLIENT_RECEIPT_CONFIRMED")
      .order("id").range(from, to)),
  ]);
  if (missions.error || receipts.error) return { status: "error" };
  const parsedMissions = z.array(missionRow).safeParse(missions.data);
  const parsedReceipts = z.array(receiptRow).safeParse(receipts.data);
  if (!parsedMissions.success || !parsedReceipts.success) return { status: "error" };
  const services = await loadSnapshotServiceNames(client, parsedMissions.data.map((mission) => mission.contract_versions.request_snapshot), locale);
  const rows = computeClientReceivables(
    parsedMissions.data.map((mission, index) => {
      const title = missionNameFromSnapshot(mission.contract_versions.request_snapshot, services) ?? `${locale === "ar" ? "المهمة" : "Mission"} ${index + 1}`;
      return { id: mission.id, label: `${title} · ${workflowStatusLabel(mission.status, locale)}`, status: mission.status, currency: mission.contract_versions.currency, priceMinor: mission.contract_versions.price_minor };
    }),
    parsedReceipts.data.map((receipt) => ({ missionId: receipt.mission_id, grossAmountMinor: receipt.gross_amount_minor })),
  );
  return { status: "success", rows };
}
