import "server-only";
import { z } from "zod";
import { unstable_rethrow } from "next/navigation";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { commissionAllocationRow, type CommissionAllocationRow } from "./commission-shares";

export type CommissionShareLoadResult =
  | { status: "success"; rows: CommissionAllocationRow[]; truncated: boolean }
  | { status: "error"; reason: "UNAUTHENTICATED" | "QUERY_FAILED" | "INVALID_RESPONSE" };

/** Most recent allocations shown on the finance page; older ones stay in the platform statements. */
export const COMMISSION_SHARE_PAGE = 50;

/** Reads the mission commission allocations of one franchise; RLS limits them to the caller's own franchise. */
export async function loadFranchiseCommissionShares(franchiseId: string): Promise<CommissionShareLoadResult> {
  if (!z.string().uuid().safeParse(franchiseId).success) return { status: "error", reason: "INVALID_RESPONSE" };
  try {
    const client = await getSupabaseServerClient();
    const { data: auth } = await client.auth.getUser();
    if (!auth.user) return { status: "error", reason: "UNAUTHENTICATED" };
    const { data, error } = await client
      .from("mission_commission_allocations")
      .select("id,case_code,price_ex_tax_minor,commission_minor,fees_minor,net_commission_minor,currency,paid_at,mission_commission_ledger_entries(beneficiary_code,numerator,denominator,amount_minor)")
      .eq("franchise_id", franchiseId)
      .order("paid_at", { ascending: false })
      .order("id")
      .limit(COMMISSION_SHARE_PAGE + 1);
    if (error) return { status: "error", reason: "QUERY_FAILED" };
    const parsed = z.array(commissionAllocationRow).safeParse(data);
    if (!parsed.success) return { status: "error", reason: "INVALID_RESPONSE" };
    return { status: "success", rows: parsed.data.slice(0, COMMISSION_SHARE_PAGE), truncated: parsed.data.length > COMMISSION_SHARE_PAGE };
  } catch (error) {
    unstable_rethrow(error);
    return { status: "error", reason: "QUERY_FAILED" };
  }
}
