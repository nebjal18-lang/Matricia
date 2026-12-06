import "server-only";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { networkReadinessCountsSchema, type NetworkReadinessCounts } from "./home-state";

/**
 * Compteurs réseau de la checklist de lancement, calculés par la base sur toutes les organisations.
 * La fonction exige un rôle plateforme et une session AAL2.
 */
export async function loadAdminNetworkReadinessCounts(): Promise<NetworkReadinessCounts | null> {
  try {
    const client = await getSupabaseServerClient();
    const { data, error } = await client.rpc("get_admin_network_readiness_counts_v1");
    if (error) return null;
    const parsed = networkReadinessCountsSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
