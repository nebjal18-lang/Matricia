import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), aal: vi.fn(), upload: vi.fn(), remove: vi.fn(), archive: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ auth: { getUser: mocks.getUser, mfa: { getAuthenticatorAssuranceLevel: mocks.aal } }, rpc: mocks.rpc }) }));
vi.mock("@/modules/shared/lib/supabase/admin", () => ({ getSupabaseAdminClient: () => ({ storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) } }) }));
vi.mock("@/modules/shared/lib/signature-documents/archive", () => ({ getOrArchiveSignatureDocument: mocks.archive }));

import { addContractSigner, recordSignerAuthority, startContractSignature } from "./actions";

const id = (digit: string) => `${digit.repeat(8)}-${digit.repeat(4)}-4${digit.repeat(3)}-8${digit.repeat(3)}-${digit.repeat(12)}`;
const idle = { status: "idle" } as const;
const setup = {
  side: "CLIENT", contractId: id("1"), contractStatus: "DRAFT", contractVersionId: id("2"), versionNumber: 1, priceMinor: "1200000", currency: "MAD",
  policy: { providerCode: "SIM", environment: "TEST", level: "SIMPLE" }, reason: null, envelope: null as null | { id: string; status: string },
  signers: [{ id: id("3"), userId: id("4"), side: "CLIENT", name: "A", authorized: false }, { id: id("5"), userId: id("6"), side: "PROVIDER", name: "B", authorized: false }], candidates: [],
};
let current = setup as typeof setup;
const calls = (name: string) => mocks.rpc.mock.calls.filter((call) => call[0] === name);
const form = (values: Record<string, string | File> = {}) => { const data = new FormData(); for (const [key, value] of Object.entries({ locale: "fr", contractId: id("1"), ...values })) data.set(key, value); return data; };
const pdf = () => new File([Buffer.from("%PDF-1.7 mandate")], "mandat.pdf", { type: "application/pdf" });
const authority = (change: Record<string, string | File> = {}) => form({ signerId: id("3"), authorityType: "MANDATE", validFrom: "2026-01-01", validUntil: "2027-01-01", evidence: pdf(), ...change });

describe("contract signature setup actions", () => {
  beforeEach(() => {
    current = structuredClone(setup);
    mocks.getUser.mockReset().mockResolvedValue({ data: { user: { id: id("4") } } });
    mocks.rpc.mockReset().mockImplementation(async (name: string) => name === "get_contract_signature_setup_v1" ? { data: current, error: null } : { data: {}, error: null });
    mocks.aal.mockReset().mockResolvedValue({ data: { currentLevel: "aal2" } });
    mocks.upload.mockReset().mockResolvedValue({ error: null });
    mocks.remove.mockReset().mockResolvedValue({ error: null });
    mocks.archive.mockReset().mockResolvedValue({ ok: true, artifact: { storage_path: "contracts/x.pdf", pdf_sha256: "a".repeat(64) } });
    mocks.revalidatePath.mockReset();
  });

  it("reads nothing for a bad request or a visitor", async () => {
    expect(await startContractSignature(idle, form({ contractId: "1 or 1=1" }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    expect(await startContractSignature(idle, form())).toEqual({ status: "error", reason: "UNAUTHENTICATED" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["the provider side", { side: "PROVIDER" }, "FORBIDDEN"],
    ["no active signature policy", { policy: null }, "NOT_CONFIGURED"],
    ["a contract already sent", { contractStatus: "PENDING_SIGNATURE" }, "CONFLICT"],
    ["an existing envelope", { envelope: { id: id("7"), status: "DRAFT" } }, "CONFLICT"],
  ] as const)("does not create an envelope for %s", async (_label, change, reason) => {
    current = { ...current, ...change } as typeof setup;
    expect(await startContractSignature(idle, form())).toEqual({ status: "error", reason });
    expect(calls("create_signature_envelope")).toHaveLength(0);
    expect(mocks.archive).not.toHaveBeenCalled();
  });

  it("creates the envelope on the archived document and its fingerprint", async () => {
    expect(await startContractSignature(idle, form())).toEqual({ status: "success" });
    expect(calls("create_signature_envelope")[0]![1]).toMatchObject({ p_contract_id: id("1"), p_document_storage_path: "contracts/x.pdf", p_document_sha256: "a".repeat(64), p_provider_code: "SIM" });
  });

  it("maps a database refusal and never reports success", async () => {
    mocks.rpc.mockImplementation(async (name: string) => name === "get_contract_signature_setup_v1" ? { data: current, error: null } : { data: null, error: { code: "42501" } });
    expect(await startContractSignature(idle, form())).toEqual({ status: "error", reason: "FORBIDDEN" });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("lets only the client side add a signer, once per person", async () => {
    current.envelope = { id: id("7"), status: "DRAFT" };
    expect(await addContractSigner(idle, form({ side: "PROVIDER", signerUserId: id("6") }))).toEqual({ status: "success" });
    expect(calls("add_contract_signature_signer_v1")[0]![1]).toMatchObject({ p_idempotency_key: `signer:${id("7")}:PROVIDER:${id("6")}` });
    current.side = "PROVIDER";
    expect(await addContractSigner(idle, form({ side: "CLIENT", signerUserId: id("4") }))).toEqual({ status: "error", reason: "FORBIDDEN" });
    expect(calls("add_contract_signature_signer_v1")).toHaveLength(1);
  });

  it.each([
    ["the other party's signer", { signerId: id("5") }, "FORBIDDEN"],
    ["a file that is not a PDF", { evidence: new File(["<html></html>"], "a.pdf") }, "FILE"],
    ["an end before the start", { validUntil: "2025-01-01" }, "VALIDATION"],
  ] as [string, Record<string, string | File>, string][])("stores nothing for %s", async (_label, change, reason) => {
    expect(await recordSignerAuthority(idle, authority(change))).toEqual({ status: "error", reason });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(calls("authorize_signature_signer")).toHaveLength(0);
  });

  it("requires the second factor before storing the proof", async () => {
    mocks.aal.mockResolvedValue({ data: { currentLevel: "aal1" } });
    expect(await recordSignerAuthority(idle, authority())).toEqual({ status: "error", reason: "MFA_REQUIRED" });
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("limits the mandate to this contract and keys it on the file", async () => {
    const sha = createHash("sha256").update("%PDF-1.7 mandate").digest("hex");
    expect(await recordSignerAuthority(idle, authority())).toEqual({ status: "success" });
    expect(calls("authorize_signature_signer")[0]![1]).toMatchObject({ p_signer_id: id("3"), p_amount_ceiling_minor: "1200000", p_currency: "MAD", p_evidence_sha256: sha, p_evidence_storage_path: `authority/${id("3")}/${sha}.pdf` });
  });

  it("removes the new file when the database refuses, but never a file that already existed", async () => {
    mocks.rpc.mockImplementation(async (name: string) => name === "get_contract_signature_setup_v1" ? { data: current, error: null } : { data: null, error: { message: "AUTHORITY_ALREADY_RECORDED" } });
    expect(await recordSignerAuthority(idle, authority())).toEqual({ status: "error", reason: "CONFLICT" });
    expect(mocks.remove).toHaveBeenCalledTimes(1);
    mocks.upload.mockResolvedValue({ error: { statusCode: "409" } });
    await recordSignerAuthority(idle, authority());
    expect(mocks.remove).toHaveBeenCalledTimes(1);
  });
});
