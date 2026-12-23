vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const getUser = vi.fn(), rpc = vi.fn(), adminRpc = vi.fn(), maybeSingle = vi.fn(), upload = vi.fn(), remove = vi.fn(), access = vi.fn();
  const client = {
    auth: { getUser: (...args: unknown[]) => getUser(...args) },
    rpc: (...args: unknown[]) => rpc(...args),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
    storage: { from: () => ({ upload, remove }) },
  };
  return { getUser, rpc, adminRpc, maybeSingle, upload, remove, access, client };
});
vi.mock("@/modules/shared/lib/supabase/admin", () => ({ getSupabaseAdminClient: () => ({ rpc: mocks.adminRpc }) }));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => mocks.client }));
vi.mock("@/modules/shared/lib/account-security/platform-access", () => ({
  loadMyPlatformAccess: () => mocks.access(),
  hasPlatformRole: (roles: Set<string>, allowed: readonly string[]) => allowed.some((role) => roles.has(role)),
}));
vi.mock("@/modules/admin/data/providers/model", async () => await import("@/modules/admin/data/providers/model"));
vi.mock("@/modules/provider/data/billing/model", async () => await import("@/modules/provider/data/billing/model"));
import { decideCompany, decideRestriction, issueAdminCreditNote, reconcileAdminPayment, recordAdminPayment, resumeAdminBillingIntent, type AdminProviderActionState } from "./actions";

const idle: AdminProviderActionState = { status: "idle" };
const id = "11111111-1111-4111-8111-111111111111";
function base() { const form = new FormData(); form.set("idempotencyKey", id); return form; }
beforeEach(() => {
  mocks.getUser.mockReset().mockResolvedValue({ data: { user: { id } } });
  mocks.access.mockReset().mockResolvedValue({ status: "ok", client: mocks.client, userId: id, email: null, roles: new Set(["FINANCE_MANAGER"]), requirementSatisfied: true });
  mocks.rpc.mockReset().mockImplementation(async (name: string) => name === "begin_provider_payment_proof_upload"
    ? { data: { outcome: "PROVIDER_PAYMENT_PROOF_UPLOAD_RESERVED", upload_id: id, storage_bucket: "provider-qualification", storage_object_path: `payments/${id}/${id}/${id}.pdf` }, error: null }
    : name === "save_my_provider_billing_intent" ? {data:{intent_id:id},error:null} : name === "finalize_my_provider_billing_intent" ? {data:{outcome:"PROVIDER_FINANCIAL_DECLARATION_SUBMITTED"},error:null} : { data: { outcome: "RECORDED" }, error: null });
  mocks.maybeSingle.mockReset().mockResolvedValue({ data: { currency: "MAD",provider_organization_id:id }, error: null });
  mocks.upload.mockReset().mockResolvedValue({ data: { path: "stored" }, error: null });
  mocks.remove.mockReset().mockResolvedValue({ data: [], error: null });
});

describe("admin provider entry restrictions", () => {
  function restrictionForm(values: Record<string, string> = {}) {
    const form = base();
    Object.entries({ organizationId: id, restrictionType: "FINANCIAL", action: "LIFTED", evidenceRefs: "Attestation bancaire 2026", reason: "Dossier financier contrôlé", ruleVersion: "provider_review_v1", ...values }).forEach(([key, value]) => form.set(key, value));
    return form;
  }
  it("lifts the restriction with the named evidence and the applied rule", async () => {
    mocks.rpc.mockResolvedValue({ data: { outcome: "PROVIDER_RESTRICTION_DECIDED" }, error: null });
    expect(await decideRestriction(idle, restrictionForm())).toEqual({ status: "success", outcome: "PROVIDER_RESTRICTION_DECIDED" });
    expect(mocks.rpc).toHaveBeenCalledWith("decide_provider_restriction", expect.objectContaining({ p_provider_organization_id: id, p_service_id: null, p_restriction_type: "FINANCIAL", p_action: "LIFTED", p_rule_version: "PROVIDER_REVIEW_V1", p_evidence_refs: ["Attestation bancaire 2026"] }));
  });
  it("refuses a lift without evidence", async () => {
    expect(await decideRestriction(idle, restrictionForm({ evidenceRefs: "" }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe("admin provider company review", () => {
  function companyForm() {
    const form = base();
    Object.entries({ organizationId: id, companyStatus: "VERIFIED", partnerContractStatus: "SIGNED", partnerContractExpiresAt: "", reason: "Pièces conformes", ruleVersion: "PROVIDER_REVIEW_V1", expectedRowVersion: "1" }).forEach(([key, value]) => form.set(key, value));
    return form;
  }
  it("queues the provider review e-mail as soon as the decision is recorded", async () => {
    mocks.adminRpc.mockReset().mockResolvedValue({ data: { queued: 1 }, error: null });
    expect(await decideCompany(idle, companyForm())).toEqual({ status: "success", outcome: "RECORDED" });
    expect(mocks.rpc).toHaveBeenCalledWith("decide_provider_company", expect.objectContaining({ p_company_status: "VERIFIED", p_correlation_id: expect.any(String) }));
    expect(mocks.adminRpc).toHaveBeenCalledWith("enqueue_provider_review_notifications_v1", { p_limit: 20 });
  });
  it("does not queue an e-mail when the decision is refused", async () => {
    mocks.adminRpc.mockReset();
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "DENIED" } });
    expect((await decideCompany(idle, companyForm())).status).toBe("error");
    expect(mocks.adminRpc).not.toHaveBeenCalled();
  });
  it("refuse sans MFA pour une mutation finance", async () => {
    mocks.access.mockResolvedValueOnce({ status: "ok", client: mocks.client, userId: id, email: null, roles: new Set(["FINANCE_MANAGER"]), requirementSatisfied: false });
    const form = base(); form.set("paymentId", id); form.set("invoiceId", id); form.set("amount", "10,00");
    expect(await reconcileAdminPayment(idle, form)).toEqual({ status: "error", reason: "MFA_REQUIRED" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe("admin provider finance actions", () => {
  it("convertit exactement les dirhams et calcule l’empreinte du justificatif", async () => {
    const form = base();
    Object.entries({ organizationId: id,invoiceId:id, paymentReference: "VIR-2026-09", paidOn: "2026-09-15", paymentMethod: "BANK_TRANSFER", currency: "MAD", amount: "1 250,50", cashAccountId: id, receivableAccountId: id }).forEach(([key, value]) => form.set(key, value));
    form.set("proofFile", new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])], "preuve.pdf", { type: "application/pdf" }));
    expect(await recordAdminPayment(idle, form)).toEqual({ status: "success", outcome: "PROVIDER_FINANCIAL_DECLARATION_SUBMITTED" });
    expect(mocks.rpc).toHaveBeenCalledWith("begin_provider_payment_proof_upload", expect.objectContaining({ p_declared_sha256: expect.stringMatching(/^[0-9a-f]{64}$/u), p_declared_size_bytes: 6 }));
    expect(mocks.upload).toHaveBeenCalledWith(expect.stringContaining("payments/"), expect.any(Buffer), expect.objectContaining({ contentType: "application/pdf", upsert: false }));
    expect(mocks.rpc).toHaveBeenCalledWith("save_my_provider_billing_intent", expect.objectContaining({p_kind:"PAYMENT",p_payload:expect.objectContaining({amountMinor:"125050",proofHash:expect.stringMatching(/^[0-9a-f]{64}$/u)})}));
    expect(mocks.rpc).toHaveBeenCalledWith("finalize_my_provider_billing_intent",{p_intent_id:id});
  });

  it("attend le scan et reprend sans nouveau téléversement", async () => {
    const form = base();
    Object.entries({ organizationId: id,invoiceId:id, paymentReference: "VIR-SCAN", paidOn: "2026-09-15", paymentMethod: "BANK_TRANSFER", currency: "MAD", amount: "10,00", cashAccountId: id, receivableAccountId: id }).forEach(([key, value]) => form.set(key, value));
    form.set("proofFile", new File([new Uint8Array([0x25,0x50,0x44,0x46,0x2d,0x31])], "preuve.pdf", { type: "application/pdf" }));
    const original = mocks.rpc.getMockImplementation()!;
    let clean = false;
    mocks.rpc.mockImplementation(async (name, args) => name === "finalize_my_provider_billing_intent" ? {data:{outcome:clean?"PROVIDER_FINANCIAL_DECLARATION_SUBMITTED":"PROVIDER_BILLING_SCAN_PENDING"},error:null} : original(name,args));
    const waiting = await recordAdminPayment(idle, form);
    expect(waiting.status).toBe("pending_scan");
    expect(mocks.rpc.mock.calls.some(([name]) => name === "record_provider_payment")).toBe(false);
    clean = true;
    expect(await recordAdminPayment(waiting, new FormData())).toEqual({status:"success", outcome:"PROVIDER_FINANCIAL_DECLARATION_SUBMITTED"});
    expect(mocks.upload).toHaveBeenCalledTimes(1);
    expect(mocks.rpc.mock.calls.filter(([name]) => name === "save_my_provider_billing_intent")).toHaveLength(1);
    expect(mocks.rpc.mock.calls.filter(([name]) => name === "finalize_my_provider_billing_intent")).toHaveLength(2);
  });

  it("reprend une intention durable après perte de l’état de formulaire",async()=>{
    const form=new FormData();form.set("intentId",id);
    expect(await resumeAdminBillingIntent({status:"idle"},form)).toEqual({status:"success"});
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith("finalize_my_provider_billing_intent",{p_intent_id:id});
  });

  it("refuse un faux PDF au lieu de fabriquer une preuve", async () => {
    const form = base();
    Object.entries({ organizationId: id,invoiceId:id, paymentReference: "VIR-2026-09", paidOn: "2026-09-15", paymentMethod: "BANK_TRANSFER", currency: "MAD", amount: "10,00", cashAccountId: id, receivableAccountId: id }).forEach(([key, value]) => form.set(key, value));
    form.set("proofFile", new File(["not-a-pdf"], "preuve.pdf", { type: "application/pdf" }));
    expect(await recordAdminPayment(idle, form)).toEqual({ status: "error", reason: "VALIDATION" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("conserve l’objet privé pour une reprise idempotente si la mutation financière échoue", async () => {
    const form = base();
    Object.entries({ organizationId: id,invoiceId:id, paymentReference: "VIR-FAIL", paidOn: "2026-09-15", paymentMethod: "BANK_TRANSFER", currency: "MAD", amount: "10,00", cashAccountId: id, receivableAccountId: id }).forEach(([key, value]) => form.set(key, value));
    form.set("proofFile", new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])], "preuve.pdf", { type: "application/pdf" }));
    mocks.rpc.mockImplementation(async (name: string) => name === "begin_provider_payment_proof_upload"
      ? { data: { outcome: "PROVIDER_PAYMENT_PROOF_UPLOAD_RESERVED", storage_bucket: "provider-qualification", storage_object_path: `payments/${id}/${id}/${id}.pdf` }, error: null }
      : { data: null, error: { code: "23514" } });
    expect(await recordAdminPayment(idle, form)).toEqual({ status: "error", reason: "CONFLICT" });
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("dérive la devise du règlement avant le rapprochement", async () => {
    const form = base(); form.set("paymentId", id); form.set("invoiceId", id); form.set("amount", "99,95");
    expect(await reconcileAdminPayment(idle, form)).toEqual({ status: "success", outcome: "RECORDED" });
    expect(mocks.rpc).toHaveBeenCalledWith("reconcile_provider_payment", expect.objectContaining({ p_allocations: [{ invoice_id: id, amount_minor: "9995" }], p_correlation_id: expect.any(String) }));
  });

  it("émet un avoir sans réécrire la facture", async () => {
    const form = base();
    form.set("invoiceId", id); form.set("creditNumber", "AV-2026-01"); form.set("issuedOn", "2026-09-21");
    form.set("subtotal", "1 000,00"); form.set("reason", "Avoir partiel documenté");
    expect(await issueAdminCreditNote(idle, form)).toEqual({ status: "success", outcome: "RECORDED" });
    expect(mocks.rpc).toHaveBeenCalledWith("issue_provider_credit_note", expect.objectContaining({ p_invoice_id: id, p_subtotal_minor: "100000", p_tax_minor: "0", p_correlation_id: expect.any(String) }));
  });
});

describe("admin provider restriction decision", () => {
  function restrictionForm(overrides: Record<string, string> = {}) {
    const form = base();
    Object.entries({ organizationId: id, serviceId: "", restrictionType: "COMPLIANCE", action: "LIFTED", reason: "Dossier complété et vérifié", evidenceRefs: "DOC-2026-001\nCHK-77", ruleVersion: "restriction-review-1", ...overrides }).forEach(([key, value]) => form.set(key, value));
    return form;
  }
  it("lève une restriction par la fonction SQL humaine, preuves en tableau, version de règle en majuscules", async () => {
    expect(await decideRestriction(idle, restrictionForm())).toEqual({ status: "success", outcome: "RECORDED" });
    expect(mocks.rpc).toHaveBeenCalledWith("decide_provider_restriction", expect.objectContaining({
      p_provider_organization_id: id, p_service_id: null, p_restriction_type: "COMPLIANCE", p_action: "LIFTED",
      p_evidence_refs: ["DOC-2026-001", "CHK-77"], p_rule_version: "RESTRICTION-REVIEW-1", p_idempotency_key: id, p_correlation_id: expect.any(String),
    }));
  });
  it("refuse sans preuve, sans motif ou avec un type inconnu, sans appeler la base", async () => {
    const invalid: Array<Record<string, string>> = [{ evidenceRefs: "  \n " }, { reason: "ab" }, { restrictionType: "OTHER" }, { action: "AUTO_LIFT" }, { ruleVersion: "x" }];
    for (const bad of invalid) {
      expect(await decideRestriction(idle, restrictionForm(bad))).toEqual({ status: "error", reason: "VALIDATION" });
    }
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("refuse un rôle sans droit de revue et une session sans MFA", async () => {
    mocks.access.mockResolvedValueOnce({ status: "ok", client: mocks.client, userId: id, email: null, roles: new Set(["READ_ONLY_AUDITOR"]), requirementSatisfied: true });
    expect(await decideRestriction(idle, restrictionForm())).toEqual({ status: "error", reason: "FORBIDDEN" });
    mocks.access.mockResolvedValueOnce({ status: "ok", client: mocks.client, userId: id, email: null, roles: new Set(["COMPLIANCE_MANAGER"]), requirementSatisfied: false });
    expect(await decideRestriction(idle, restrictionForm())).toEqual({ status: "error", reason: "MFA_REQUIRED" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
