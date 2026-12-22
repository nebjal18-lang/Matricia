import { z } from "zod";
import type { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import type { ProviderIdentityProgress } from "./progress";

const identitySource = z.object({
  profile_version: z.number().int().nonnegative(),
  currently_verified: z.boolean(),
  submission: z.object({ profile_version: z.number().int().positive() }).nullable(),
});

/** Same rule as the identity page: a submission counts only for the current profile version. */
export function providerIdentityProgress(value: unknown): ProviderIdentityProgress | null {
  const parsed = identitySource.safeParse(value);
  if (!parsed.success) return null;
  if (parsed.data.currently_verified) return "verified";
  if (parsed.data.profile_version === 0) return "missing";
  return parsed.data.submission?.profile_version === parsed.data.profile_version ? "submitted" : "saved";
}

/** Reserved to owners and managers by the database; null when it cannot be read. */
export async function loadProviderIdentityProgress(client: Awaited<ReturnType<typeof getSupabaseServerClient>>, organizationId: string): Promise<ProviderIdentityProgress | null> {
  const result = await client.rpc("get_my_provider_legal_identity_v1", { p_organization_id: organizationId });
  return result.error ? null : providerIdentityProgress(result.data);
}
