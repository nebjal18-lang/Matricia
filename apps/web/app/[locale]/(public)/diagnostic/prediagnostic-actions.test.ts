import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrediagnosticRules } from "@matricia/prediagnostic-engine";
import rulesSource from "@matricia/prediagnostic-engine/rules/v1.json";

const rules = rulesSource as unknown as PrediagnosticRules;
const { rpc, revalidatePath, recordMarketingFunnelEvent, loadRules } = vi.hoisted(() => ({
  rpc: vi.fn(), revalidatePath: vi.fn(), recordMarketingFunnelEvent: vi.fn(), loadRules: vi.fn(),
}));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ rpc }) }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/modules/shared/lib/marketing-autopilot/funnel", () => ({ recordMarketingFunnelEvent }));
vi.mock("@/modules/public/data/prediagnostic/rules-repository", () => ({ loadPublishedPrediagnosticRules: loadRules, loadPrediagnosticFranchiseId: async () => null }));
import { savePublicPrediagnostic } from "./prediagnostic-actions";

const organizationId = "00000000-0000-4000-8000-000000000001";
const intakeId = "00000000-0000-4000-8000-000000000002";
/** Finance path ending on a result: second situation of ACC-S1, then « I do not know ». */
const finished = {
  locale: "fr", rulesVersion: 1, domain: "finance", sector: "COMM", size: "TPE",
  answers: [
    { question: "ACC-S1", option: "b" }, { question: "ACC-S3", option: "UNKNOWN" }, { question: "ACC-C3", option: "UNKNOWN" },
    { question: "ACC-S2", option: "UNKNOWN" }, { question: "ACC-C2", option: "UNKNOWN" }, { question: "ACC-S4", option: "UNKNOWN" },
    { question: "ACC-S5", option: "UNKNOWN" }, { question: "ACC-C5", option: "UNKNOWN" }, { question: "ACC-S6", option: "UNKNOWN" },
    { question: "ACC-C6", option: "UNKNOWN" },
  ],
};

describe("savePublicPrediagnostic", () => {
  beforeEach(() => {
    rpc.mockReset(); revalidatePath.mockReset(); recordMarketingFunnelEvent.mockReset();
    loadRules.mockResolvedValue({ version: 1, contentHash: "0".repeat(64), rules });
    rpc.mockResolvedValue({ data: { outcome: "PUBLIC_DIAGNOSTIC_INTAKE_SAVED", intake_id: intakeId, status: "INDICATIVE", replayed: false }, error: null });
  });

  it("recomputes the result on the server and sends only codes of that rules version", async () => {
    expect(await savePublicPrediagnostic({ organizationId, state: finished })).toEqual({ status: "success", intakeId });
    const [name, args] = rpc.mock.calls[0]!;
    expect(name).toBe("save_prediagnostic_intake_v3");
    expect(args).toMatchObject({ p_organization_id: organizationId, p_rules_version: 1, p_locale: "fr" });
    expect(args.p_state).toEqual({ domain: "finance", sector: "COMM", size: "TPE", answers: finished.answers, general_answers: [], declined_domains: [] });
    expect(args.p_needs).toEqual([{ service: "ACC-CLEANUP", level: "NET", urgent: false }, { service: "ACC-BOOKKEEPING", level: "PROBABLE", urgent: false }]);
    expect(args.p_result).toEqual({ related: [], to_verify: ["ACC-S3", "ACC-S2", "ACC-S4", "ACC-S5", "ACC-S6"], other_domains: [] });
    expect(args.p_idempotency_key).toMatch(/^[0-9a-f]{64}$/u);
    expect(recordMarketingFunnelEvent).toHaveBeenCalledWith("DIAGNOSTIC_STARTED", intakeId);
    expect(revalidatePath).toHaveBeenCalledWith("/fr/client/diagnostics");
  });

  it("gives the same idempotency key for the same answers and does not count a replay twice", async () => {
    await savePublicPrediagnostic({ organizationId, state: finished });
    rpc.mockResolvedValueOnce({ data: { outcome: "PUBLIC_DIAGNOSTIC_INTAKE_SAVED", intake_id: intakeId, status: "INDICATIVE", replayed: true }, error: null });
    await savePublicPrediagnostic({ organizationId, state: finished });
    expect(rpc.mock.calls[1]![1].p_idempotency_key).toBe(rpc.mock.calls[0]![1].p_idempotency_key);
    expect(recordMarketingFunnelEvent).toHaveBeenCalledTimes(1);
  });

  it("never saves a prediagnostic that is not finished", async () => {
    expect(await savePublicPrediagnostic({ organizationId, state: { ...finished, answers: finished.answers.slice(0, 1) } })).toEqual({ status: "error", reason: "VALIDATION" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses free text, a foreign field or another rules version before calling the database", async () => {
    expect(await savePublicPrediagnostic({ organizationId, state: { ...finished, answers: [{ question: "ACC-S1", option: "Texte libre" }] } })).toEqual({ status: "error", reason: "VALIDATION" });
    expect(await savePublicPrediagnostic({ organizationId, state: finished, email: "client@example.invalid" })).toEqual({ status: "error", reason: "VALIDATION" });
    expect(await savePublicPrediagnostic({ organizationId, state: { ...finished, rulesVersion: 2 } })).toEqual({ status: "error", reason: "RULES_CHANGED" });
    expect(await savePublicPrediagnostic({ organizationId: "pas-un-uuid", state: finished })).toEqual({ status: "error", reason: "VALIDATION" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("maps a refused organization and an unavailable database", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "42501" } });
    expect(await savePublicPrediagnostic({ organizationId, state: finished })).toEqual({ status: "error", reason: "FORBIDDEN" });
    rpc.mockResolvedValueOnce({ data: null, error: { code: "08006" } });
    expect(await savePublicPrediagnostic({ organizationId, state: finished })).toEqual({ status: "error", reason: "UNAVAILABLE" });
    loadRules.mockResolvedValueOnce(null);
    expect(await savePublicPrediagnostic({ organizationId, state: finished })).toEqual({ status: "error", reason: "UNAVAILABLE" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
