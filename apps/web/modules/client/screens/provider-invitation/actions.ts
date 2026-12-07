"use server";

import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { providerClientInvitationTokenHash } from "@/modules/provider/data/client-invitations/token";
import { openedProviderInvitationSchema, providerInvitationFailure, providerInvitationLinkSchema, type ProviderInvitationState } from "./model";

export async function openProviderClientInvitation(_: ProviderInvitationState, form: FormData): Promise<ProviderInvitationState> {
  const parsed = providerInvitationLinkSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const client = await getSupabaseServerClient();
  const auth = await client.auth.getUser();
  if (auth.error && auth.error.status !== 401) return { status: "error", reason: "FAILED" };
  if (!auth.data.user) return { status: "error", reason: "UNAUTHENTICATED" };
  const loaded = await client.rpc("open_provider_client_invitation_v1", { p_invitation_id: parsed.data.invitationId, p_token_hash: providerClientInvitationTokenHash(parsed.data.token) });
  if (loaded.error) return { status: "error", reason: providerInvitationFailure(loaded.error) };
  const invitation = openedProviderInvitationSchema.safeParse(loaded.data);
  return invitation.success && invitation.data.invitation_id === parsed.data.invitationId ? { status: "opened", invitation: invitation.data } : { status: "error", reason: "FAILED" };
}

export async function acceptProviderClientInvitation(_: ProviderInvitationState, form: FormData): Promise<ProviderInvitationState> {
  const parsed = providerInvitationLinkSchema.extend({ organizationId: z.string().uuid(), idempotencyKey: z.string().uuid(), confirmed: z.literal("yes") }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const client = await getSupabaseServerClient();
  const auth = await client.auth.getUser();
  if (auth.error && auth.error.status !== 401) return { status: "error", reason: "FAILED" };
  if (!auth.data.user) return { status: "error", reason: "UNAUTHENTICATED" };
  const accepted = await client.rpc("accept_provider_client_invitation_v1", {
    p_invitation_id: parsed.data.invitationId, p_token_hash: providerClientInvitationTokenHash(parsed.data.token),
    p_client_organization_id: parsed.data.organizationId, p_idempotency_key: parsed.data.idempotencyKey,
  });
  if (accepted.error) return { status: "error", reason: providerInvitationFailure(accepted.error) };
  const result = z.object({ outcome: z.literal("PROVIDER_CLIENT_REFERRAL_REGISTERED"), invitation_id: z.literal(parsed.data.invitationId), client_organization_id: z.literal(parsed.data.organizationId) }).safeParse(accepted.data);
  return result.success ? { status: "success", organizationId: result.data.client_organization_id } : { status: "error", reason: "FAILED" };
}
