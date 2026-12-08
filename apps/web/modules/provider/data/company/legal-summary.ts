import { providerLegalIdentitySchema } from "@/modules/provider/screens/identity/model";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

/** Legal name and sector shown on the company page; same RPC as the identity page. */
export type ProviderLegalSummary = { status: "success"; legalName: string; sector: string | null; activity: string | null } | { status: "error" };

export async function loadProviderLegalSummary(organizationId: string | null): Promise<ProviderLegalSummary> {
  if (!organizationId) return { status: "error" };
  const client = await getSupabaseServerClient();
  const result = await client.rpc("get_my_provider_legal_identity_v1", { p_organization_id: organizationId });
  if (result.error) return { status: "error" };
  const parsed = providerLegalIdentitySchema.safeParse(result.data);
  if (!parsed.success) return { status: "error" };
  return {
    status: "success",
    legalName: parsed.data.legal_name,
    sector: parsed.data.profile?.sector?.trim() || null,
    activity: parsed.data.profile?.activity?.trim() || null,
  };
}
