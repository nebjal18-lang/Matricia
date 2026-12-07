import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getUser: vi.fn() }));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ rpc: mocks.rpc, auth: { getUser: mocks.getUser } }) }));
import { providerClientInvitationTokenHash } from "@/modules/provider/data/client-invitations/token";
import { acceptProviderClientInvitation, openProviderClientInvitation } from "./actions";
import { providerInvitationFailure } from "./model";

const invitationId = "33333333-3333-4333-8333-333333333333", organizationId = "44444444-4444-4444-8444-444444444444";
const token = "A".repeat(43), idle = { status: "idle" } as const;
function form(values: Record<string, string>) { const f = new FormData(); for (const [k, v] of Object.entries(values)) f.set(k, v); return f; }
const link = { locale: "fr", invitationId, token };

beforeEach(() => {
  mocks.getUser.mockReset().mockResolvedValue({ data: { user: { id: "u" } }, error: null });
  mocks.rpc.mockReset();
});

describe("provider client invitation actions", () => {
  it("opens with the hashed token only and lists organizations", async () => {
    mocks.rpc.mockResolvedValue({ data: { invitation_id: invitationId, provider_name: "Prestataire", status: "OPENED", organizations: [{ id: organizationId, name: "Client SA" }], expires_at: "2027-01-01", delivery_mode: "EXTERNAL" }, error: null });
    const state = await openProviderClientInvitation(idle, form(link));
    expect(state.status).toBe("opened");
    expect(mocks.rpc).toHaveBeenCalledWith("open_provider_client_invitation_v1", { p_invitation_id: invitationId, p_token_hash: providerClientInvitationTokenHash(token) });
  });
  it("rejects a malformed link and a signed-out user before any RPC", async () => {
    await expect(openProviderClientInvitation(idle, form({ ...link, token: "short" }))).resolves.toEqual({ status: "error", reason: "VALIDATION" });
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(openProviderClientInvitation(idle, form(link))).resolves.toEqual({ status: "error", reason: "UNAUTHENTICATED" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("requires explicit confirmation, then freezes the attribution", async () => {
    const values = { ...link, organizationId, idempotencyKey: "55555555-5555-4555-8555-555555555555" };
    await expect(acceptProviderClientInvitation(idle, form(values))).resolves.toEqual({ status: "error", reason: "VALIDATION" });
    mocks.rpc.mockResolvedValue({ data: { outcome: "PROVIDER_CLIENT_REFERRAL_REGISTERED", invitation_id: invitationId, client_organization_id: organizationId }, error: null });
    await expect(acceptProviderClientInvitation(idle, form({ ...values, confirmed: "yes" }))).resolves.toEqual({ status: "success", organizationId });
    expect(mocks.rpc).toHaveBeenCalledWith("accept_provider_client_invitation_v1", expect.objectContaining({ p_client_organization_id: organizationId, p_token_hash: providerClientInvitationTokenHash(token) }));
  });
  it("maps database refusals", () => {
    expect(providerInvitationFailure({ code: "42501", message: "MFA_REQUIRED" })).toBe("MFA_REQUIRED");
    expect(providerInvitationFailure({ code: "42501", message: "PROVIDER_CLIENT_RECIPIENT_DENIED" })).toBe("FORBIDDEN");
    expect(providerInvitationFailure({ code: "55000" })).toBe("INACTIVE");
    expect(providerInvitationFailure({ code: "23505" })).toBe("CONFLICT");
    expect(providerInvitationFailure({ code: "XX000" })).toBe("FAILED");
  });
});
