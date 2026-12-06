import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { providerClientInvitationToken, providerClientInvitationTokenHash } from "./token";

export const providerClientInvitationRowSchema = z.object({
  id: z.string().uuid(),
  contact_email: z.string(),
  locale: z.enum(["fr", "ar"]),
  status: z.enum(["QUEUED", "REGISTERED", "EXPIRED", "REVOKED"]),
  expires_at: z.string(),
  sent_at: z.string().nullable(),
  registered_at: z.string().nullable(),
  created_at: z.string(),
});
export type ProviderClientInvitationRow = z.infer<typeof providerClientInvitationRowSchema>;
export type ProviderClientInvitationView = ProviderClientInvitationRow & { display: "PENDING" | "SENT" | "ACCEPTED" | "EXPIRED" };

export type ProviderClientInvitationFailure =
  | "VALIDATION" | "FORBIDDEN" | "MFA_REQUIRED" | "ALREADY_PENDING" | "RATE_LIMITED" | "KEY_UNCONFIGURED" | "UNAVAILABLE";

export const inviteProviderClientSchema = z.object({
  organizationId: z.string().uuid(),
  email: z.string().trim().toLowerCase().email().max(320),
  locale: z.enum(["fr", "ar"]),
  idempotencyKey: z.string().uuid(),
});

/** Stable id for a given form submission and address, so a retried submission never creates a second invitation. */
export function providerClientInvitationId(idempotencyKey: string, email: string): string {
  const bytes = createHash("sha256").update(`matricia.provider.client.invitation.v1:${idempotencyKey}:${email.trim().toLowerCase()}`).digest().subarray(0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function providerClientInvitationFailure(error: { code?: string; message?: string } | null | undefined): ProviderClientInvitationFailure {
  const message = error?.message ?? "";
  if (message.includes("MFA_REQUIRED")) return "MFA_REQUIRED";
  if (message.includes("ALREADY_PENDING")) return "ALREADY_PENDING";
  if (message.includes("RATE_LIMITED") || error?.code === "54000") return "RATE_LIMITED";
  if (error?.code === "42501") return "FORBIDDEN";
  if (error?.code === "22023") return "VALIDATION";
  return "UNAVAILABLE";
}

/** Display state computed from the database row: expiry is judged on the stored date. */
export function providerClientInvitationDisplay(row: ProviderClientInvitationRow, now = Date.now()): ProviderClientInvitationView["display"] {
  if (row.status === "REGISTERED") return "ACCEPTED";
  if (row.status !== "QUEUED" || Date.parse(row.expires_at) <= now) return "EXPIRED";
  return row.sent_at ? "SENT" : "PENDING";
}

export async function listProviderClientInvitations(organizationId: string): Promise<{ status: "success"; rows: ProviderClientInvitationView[] } | { status: "error" }> {
  const client = await getSupabaseServerClient();
  const result = await client.from("provider_client_invitations")
    .select("id,contact_email,locale,status,expires_at,sent_at,registered_at,created_at")
    .eq("provider_organization_id", organizationId).order("created_at", { ascending: false }).limit(50);
  if (result.error) return { status: "error" };
  const parsed = z.array(providerClientInvitationRowSchema).safeParse(result.data);
  if (!parsed.success) return { status: "error" };
  const now = Date.now();
  return { status: "success", rows: parsed.data.map((row) => ({ ...row, display: providerClientInvitationDisplay(row, now) })) };
}

export async function inviteProviderClient(input: unknown): Promise<{ status: "success" } | { status: "error"; reason: ProviderClientInvitationFailure }> {
  const parsed = inviteProviderClientSchema.safeParse(input);
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const value = parsed.data;
  const invitationId = providerClientInvitationId(value.idempotencyKey, value.email);
  let tokenHash: string;
  try { tokenHash = providerClientInvitationTokenHash(providerClientInvitationToken(invitationId)); } catch { return { status: "error", reason: "KEY_UNCONFIGURED" }; }
  const client = await getSupabaseServerClient();
  const response = await client.rpc("invite_provider_client_v1", {
    p_provider_organization_id: value.organizationId,
    p_invitation_id: invitationId,
    p_contact_email: value.email,
    p_locale: value.locale,
    p_token_hash: tokenHash,
    p_idempotency_key: value.idempotencyKey,
  });
  if (response.error) return { status: "error", reason: providerClientInvitationFailure(response.error) };
  const output = z.object({ outcome: z.literal("PROVIDER_CLIENT_INVITATION_QUEUED"), invitation_id: z.literal(invitationId) }).safeParse(response.data);
  return output.success ? { status: "success" } : { status: "error", reason: "UNAVAILABLE" };
}
