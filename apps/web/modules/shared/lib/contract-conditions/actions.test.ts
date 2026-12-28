import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ContractConditions } from "./repository";

const rpc = vi.fn();
const load = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "u" } } }) }, rpc }) }));
vi.mock("./repository", () => ({ loadContractConditions: (...args: unknown[]) => load(...args) }));

import { decideConditions, proposeConditions, recordObligationStep } from "./actions";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const hash = "a".repeat(64);
const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const scope = { side: "CLIENT", organizationId: uuid(1), contractId: uuid(2), idempotencyKey: uuid(3) };
const idle = { status: "idle" as const };
const conditions = (events: ContractConditions["obligations"][number]["events"]): ContractConditions => ({
  contractId: uuid(2), status: "ACTIVE", version: { id: uuid(4), number: 1 }, names: { CLIENT: "A", PROVIDER: "B" },
  clientOrganizationId: uuid(1), providerOrganizationId: uuid(5),
  viewer: { side: "CLIENT", canCommit: true, bothSides: false, canTrack: true },
  proposals: [],
  obligations: [{ id: uuid(6), key: "OBL_1", version: 1, obligor: "PROVIDER", dueRule: {}, acceptanceRule: {}, noticeRule: {}, events }],
});
const delivered = [{ id: 1, type: "EVIDENCE_SUBMITTED" as const, evidenceHash: hash, reason: "Livré", occurredAt: "2027-02-01T10:00:00Z" }];
const step = (values: Record<string, string>) => form({ ...scope, obligationId: uuid(6), reason: "Vu et contrôlé", evidenceHash: hash, ...values });

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ data: { outcome: "OK_RECORDED" }, error: null });
  load.mockReset().mockResolvedValue({ status: "success", value: conditions(delivered) });
});

describe("commandes des conditions", () => {
  it("propose avec les parties lues en base, pas celles du navigateur", async () => {
    const draft = { effectiveDate: "2027-01-01", expiryDate: "", renewalMode: "NONE", renewalNoticeDays: 0, suspensionNoticeDays: 1, suspensionConditions: "Suspension", terminationNoticeDays: 1, terminationConditions: "Résiliation", documentPriority: "CONTRACT_FIRST", legalHold: false, annexes: [], obligations: [{ obligor: "PROVIDER", label: "Livrer", dueDate: "2027-02-01", criteria: "Conforme", reviewDays: 5, noticeDays: 2 }] };
    expect(await proposeConditions(idle, form({ ...scope, versionId: uuid(4), draft: JSON.stringify(draft) }))).toEqual({ status: "success", outcome: "OK_RECORDED" });
    const [name, args] = rpc.mock.calls[0]!;
    expect(name).toBe("record_contract_lifecycle_bundle_v41");
    expect(args).toMatchObject({ p_contract_version_id: uuid(4), p_idempotency_key: uuid(3), p_obligations: [{ obligor_organization_id: uuid(5), beneficiary_organization_id: uuid(1) }] });
  });

  it("n'envoie rien pour une saisie invalide ou une version dépassée", async () => {
    expect(await proposeConditions(idle, form({ ...scope, versionId: uuid(4), draft: "{" }))).toEqual({ status: "error", reason: "VALIDATION" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("exige la case de lecture pour accepter et transmet l'empreinte lue", async () => {
    const values = { proposalId: uuid(7), contentHash: hash, decision: "ACCEPT", reason: "D'accord", idempotencyKey: uuid(3) };
    expect(await decideConditions(idle, form(values))).toEqual({ status: "error", reason: "CONFIRMATION_REQUIRED" });
    expect(rpc).not.toHaveBeenCalled();
    await decideConditions(idle, form({ ...values, confirmed: "yes" }));
    expect(rpc).toHaveBeenCalledWith("decide_contract_lifecycle_bundle_v41", { p_proposal_id: uuid(7), p_expected_content_hash: hash, p_decision: "ACCEPT", p_reason: "D'accord", p_idempotency_key: uuid(3) });
  });

  it("traduit les refus de la base sans montrer leur texte", async () => {
    const values = form({ proposalId: uuid(7), contentHash: hash, decision: "REJECT", reason: "Trop court", idempotencyKey: uuid(3) });
    for (const [error, reason] of [
      [{ code: "42501", message: "CONTRACT_LIFECYCLE_COUNTERPARTY_REQUIRED" }, "FORBIDDEN"],
      [{ code: "55000", message: "CONTRACT_LIFECYCLE_ALREADY_DECIDED" }, "ALREADY_DECIDED"],
      [{ code: "PT409", message: "CONTRACT_LIFECYCLE_PROPOSAL_CHANGED" }, "PROPOSAL_CHANGED"],
      [{ code: "XX000", message: "boom" }, "FAILED"],
    ] as const) {
      rpc.mockResolvedValueOnce({ data: null, error });
      expect(await decideConditions(idle, values)).toEqual({ status: "error", reason });
    }
  });

  it("enregistre la réception sur la preuve examinée", async () => {
    await recordObligationStep(idle, step({ eventType: "ACCEPTED" }));
    expect(rpc).toHaveBeenCalledWith("record_contract_obligation_delivery_v41", { p_obligation_id: uuid(6), p_event_type: "ACCEPTED", p_evidence_hash: hash, p_reason: "Vu et contrôlé", p_idempotency_key: uuid(3) });
  });

  it("refuse une preuve remplacée entre-temps, une étape hors ordre ou du mauvais côté", async () => {
    const refused: Record<string, string>[] = [{ eventType: "ACCEPTED", evidenceHash: "b".repeat(64) }, { eventType: "BREACHED" }, { eventType: "EVIDENCE_SUBMITTED" }];
    for (const values of refused) {
      expect(await recordObligationStep(idle, step(values))).toEqual({ status: "error", reason: "CONFLICT" });
    }
    expect(await recordObligationStep(idle, step({ eventType: "REJECTED", evidenceHash: "" }))).toEqual({ status: "error", reason: "EVIDENCE_REQUIRED" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("n'envoie pas de preuve avec une renonciation", async () => {
    load.mockResolvedValue({ status: "success", value: conditions([]) });
    await recordObligationStep(idle, step({ eventType: "WAIVED", evidenceHash: "" }));
    expect(rpc).toHaveBeenCalledWith("record_contract_obligation_delivery_v41", expect.objectContaining({ p_event_type: "WAIVED", p_evidence_hash: null }));
  });
});
