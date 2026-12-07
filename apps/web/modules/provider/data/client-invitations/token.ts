import { createHash, createHmac } from "node:crypto";

const purpose = "matricia.provider.client.invitation.v1";

/** Link token derived from the invitation id, so a lost response or a resend never needs a stored secret. */
export function providerClientInvitationToken(invitationId: string, key = process.env.APP_ENCRYPTION_KEY): string {
  if (!key || Buffer.byteLength(key, "utf8") < 32) throw new Error("PROVIDER_CLIENT_INVITATION_KEY_UNCONFIGURED");
  return createHmac("sha256", key).update(`${purpose}:${invitationId}`).digest("base64url");
}

export function providerClientInvitationTokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
