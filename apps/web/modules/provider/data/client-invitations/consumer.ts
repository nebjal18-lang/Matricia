import { z } from "zod";
import { getSupabaseAdminClient } from "@/modules/shared/lib/supabase/admin";
import { deliverNotification } from "@/modules/shared/lib/notification-delivery/adapter";
import { providerClientInvitationToken, providerClientInvitationTokenHash } from "./token";

const loaded = z.object({
  outcome: z.literal("READY"), invitation_id: z.string().uuid(), locale: z.enum(["fr", "ar"]),
  contact_email: z.string().email(), provider_name: z.string().min(1).max(200), expires_at: z.string(),
  token_hash: z.string().regex(/^[0-9a-f]{64}$/u),
}).strict();
const done = z.object({ outcome: z.enum(["ALREADY_SENT", "CANCELLED"]), invitation_id: z.string().uuid() }).strict();

/** Outbox consumer for ProviderClientInvitationQueuedV1: same contract as the franchise network invitation consumer. */
export async function consumeProviderClientInvitation(outboxId: string, invitationId: string): Promise<{ ok: boolean; code: string }> {
  const admin = getSupabaseAdminClient();
  const response = await admin.rpc("load_provider_client_invitation_delivery_v1", { p_outbox_id: outboxId, p_invitation_id: invitationId });
  if (response.error) return { ok: false, code: "PROVIDER_CLIENT_DELIVERY_UNAVAILABLE" };
  const finished = done.safeParse(response.data);
  if (finished.success && finished.data.invitation_id === invitationId) return { ok: true, code: finished.data.outcome };
  const parsed = loaded.safeParse(response.data);
  if (!parsed.success || parsed.data.invitation_id !== invitationId) return { ok: false, code: "PROVIDER_CLIENT_DELIVERY_INVALID" };
  const i = parsed.data;
  let token: string;
  try { token = providerClientInvitationToken(invitationId); } catch { return { ok: false, code: "PROVIDER_CLIENT_KEY_UNCONFIGURED" }; }
  if (providerClientInvitationTokenHash(token) !== i.token_hash) return { ok: false, code: "PROVIDER_CLIENT_KEY_MISMATCH" };
  // Fail closed rather than sending an email without a usable link.
  try {
    const origin = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "");
    if (origin.protocol !== "https:" || origin.username || origin.password) return { ok: false, code: "PROVIDER_CLIENT_ORIGIN_INVALID" };
  } catch { return { ok: false, code: "PROVIDER_CLIENT_ORIGIN_INVALID" }; }
  const ar = i.locale === "ar";
  const path = `/${i.locale}/invitation-prestataire?${new URLSearchParams({ invitationId, token })}`;
  const result = await deliverNotification({
    deliveryId: outboxId, channel: "EMAIL", recipientEmail: i.contact_email, locale: ar ? "ar-MA" : "fr-MA",
    subject: ar ? `${i.provider_name} يدعوكم إلى ماتريسيا` : `${i.provider_name} vous invite sur Matricia`,
    body: ar
      ? "يدعوكم مقدّم خدماتكم إلى متابعة مهامكم معه على ماتريسيا. سجّلوا الدخول ببريد الدعوة ثم اختاروا مؤسستكم. لا تمنح الدعوة أي دور أو حق داخل مؤسستكم."
      : "Votre prestataire vous invite à suivre vos missions avec lui sur Matricia. Connectez-vous avec l’adresse qui a reçu cette invitation, puis choisissez votre organisation. Cette invitation n’accorde aucun rôle ni aucun droit sur votre organisation.",
    ctaPath: path, providerIdempotencyKey: `provider-client-invitation:${invitationId}`,
  }, { env: process.env, fetch });
  if (result.outcome !== "DELIVERED" && result.outcome !== "SENT") return { ok: false, code: "errorCode" in result ? result.errorCode : "PROVIDER_CLIENT_DELIVERY_INVALID" };
  const complete = await admin.rpc("complete_provider_client_invitation_delivery_v1", {
    p_outbox_id: outboxId, p_invitation_id: invitationId, p_provider_message_id: result.providerMessageId,
    p_delivery_mode: result.evidence.adapter === "EMAIL_DEMO" ? "NON_CONTRACTUAL_DEMO" : "EXTERNAL",
  });
  const final = z.object({ outcome: z.enum(["PROVIDER_CLIENT_INVITATION_SENT", "CANCELLED"]), invitation_id: z.literal(invitationId) }).safeParse(complete.data);
  return complete.error || !final.success ? { ok: false, code: "PROVIDER_CLIENT_DELIVERY_UNCONFIRMED" } : { ok: true, code: final.data.outcome };
}
