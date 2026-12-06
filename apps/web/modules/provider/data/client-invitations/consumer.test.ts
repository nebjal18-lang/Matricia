import { beforeEach, describe, expect, it, vi } from "vitest";
import { providerClientInvitationToken, providerClientInvitationTokenHash } from "./token";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), deliver: vi.fn() }));
vi.mock("@/modules/shared/lib/supabase/admin", () => ({ getSupabaseAdminClient: () => ({ rpc: mocks.rpc }) }));
vi.mock("@/modules/shared/lib/notification-delivery/adapter", () => ({ deliverNotification: mocks.deliver }));
import { consumeProviderClientInvitation } from "./consumer";

const id = "22222222-2222-4222-8222-222222222222";
const key = "local-test-key-with-at-least-32-bytes";
function ready() {
  return { outcome: "READY", invitation_id: id, locale: "ar", contact_email: "client@example.invalid", provider_name: "Prestataire TEST", expires_at: "2027-01-05T00:00:00Z", token_hash: providerClientInvitationTokenHash(providerClientInvitationToken(id, key)) };
}

beforeEach(() => {
  vi.stubEnv("APP_ENCRYPTION_KEY", key); vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://matricia.example.invalid");
  mocks.rpc.mockReset().mockImplementation(async (name: string) => ({ data: name.startsWith("load_") ? ready() : { outcome: "PROVIDER_CLIENT_INVITATION_SENT", invitation_id: id }, error: null }));
  mocks.deliver.mockReset().mockResolvedValue({ outcome: "SENT", providerMessageId: "msg-1", evidence: { adapter: "EMAIL_RESEND" } });
});

describe("provider client invitation consumer", () => {
  it("sends the Arabic link to the acceptance page and confirms delivery", async () => {
    await expect(consumeProviderClientInvitation("7", id)).resolves.toEqual({ ok: true, code: "PROVIDER_CLIENT_INVITATION_SENT" });
    expect(mocks.rpc).toHaveBeenNthCalledWith(1, "load_provider_client_invitation_delivery_v1", { p_outbox_id: "7", p_invitation_id: id });
    const job = mocks.deliver.mock.calls[0]![0];
    expect(job.locale).toBe("ar-MA"); expect(job.recipientEmail).toBe("client@example.invalid");
    const target = new URL(job.ctaPath, "https://matricia.example.invalid");
    expect(target.pathname).toBe("/ar/invitation-prestataire"); expect(target.searchParams.get("token")).toBe(providerClientInvitationToken(id, key));
    expect(job.providerIdempotencyKey).toBe(`provider-client-invitation:${id}`);
    expect(mocks.rpc).toHaveBeenLastCalledWith("complete_provider_client_invitation_delivery_v1", expect.objectContaining({ p_provider_message_id: "msg-1", p_delivery_mode: "EXTERNAL" }));
  });
  it.each(["ALREADY_SENT", "CANCELLED"])("acknowledges %s without sending", async (outcome) => {
    mocks.rpc.mockResolvedValue({ data: { outcome, invitation_id: id }, error: null });
    await expect(consumeProviderClientInvitation("7", id)).resolves.toEqual({ ok: true, code: outcome });
    expect(mocks.deliver).not.toHaveBeenCalled();
  });
  it("fails closed on a key mismatch, a non-https origin or a failed send", async () => {
    vi.stubEnv("APP_ENCRYPTION_KEY", "another-local-test-key-with-32-bytes!!");
    await expect(consumeProviderClientInvitation("7", id)).resolves.toEqual({ ok: false, code: "PROVIDER_CLIENT_KEY_MISMATCH" });
    vi.stubEnv("APP_ENCRYPTION_KEY", key); vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://matricia.example.invalid");
    await expect(consumeProviderClientInvitation("7", id)).resolves.toEqual({ ok: false, code: "PROVIDER_CLIENT_ORIGIN_INVALID" });
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://matricia.example.invalid");
    mocks.deliver.mockResolvedValue({ outcome: "FAILED", errorCode: "EMAIL_REJECTED" });
    await expect(consumeProviderClientInvitation("7", id)).resolves.toEqual({ ok: false, code: "EMAIL_REJECTED" });
    expect(mocks.rpc).not.toHaveBeenCalledWith("complete_provider_client_invitation_delivery_v1", expect.anything());
  });
});
