import {beforeEach, describe, expect, it, vi} from "vitest";
const mocks = vi.hoisted(() => ({rpc: vi.fn(), getUser: vi.fn()}));
vi.mock("next/cache", () => ({revalidatePath: vi.fn()}));
vi.mock("@/modules/shared/lib/supabase/server", () => ({getSupabaseServerClient: async () => ({auth: {getUser: mocks.getUser}, rpc: mocks.rpc})}));
import {manageContractPolicy} from "./actions";
const id = "11111111-1111-4111-8111-111111111111";
const form = (values: Record<string, string>) => {const data = new FormData(); for (const [key, value] of Object.entries({locale: "fr", idempotencyKey: id, ...values})) data.set(key, value); return data;};
beforeEach(() => {mocks.rpc.mockReset(); mocks.getUser.mockResolvedValue({data: {user: {id}}});});
describe("approved contract policies", () => {
  it("requires explicit review before approval", async () => {
    expect(await manageContractPolicy({status: "idle"}, form({intent: "approve", policyId: id, reason: "Independent actual review"}))).toEqual({status: "error", reason: "VALIDATION"});
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("permits a reasoned refusal without a false approval attestation", async () => {
    mocks.rpc.mockResolvedValue({data: {outcome: "CONTRACT_POLICY_VERSION_DECIDED", policy_version_id: id}, error: null});
    expect(await manageContractPolicy({status: "idle"}, form({intent: "reject", policyId: id, reason: "Incomplete legal review"}))).toEqual({status: "success"});
    expect(mocks.rpc).toHaveBeenCalledWith("decide_contract_policy_version_v1", expect.objectContaining({p_approve: false}));
  });
  const template = { intent: "create", kind: "TEMPLATE", code: "TEMPLATE_MA", version: "1", libraryId: id, serviceId: "", countryCode: "MA", titleFr: "Modèle", titleAr: "نموذج", validFrom: "2026-12-01", validUntil: "", approvalReference: "DECISION-2026-01", supersedes: "", clausesFr: "Clauses intégrales", clausesAr: "البنود الكاملة" };
  const delays = { disputeVersion: "LITIGE-1", responseHours: "48", urgentResponseHours: "8", correctionBusinessDays: "3", reviewBusinessDays: "5", appealHours: "72" };
  it("freezes the dispute rule inside the proposed template clauses", async () => {
    mocks.rpc.mockResolvedValue({data: {outcome: "CONTRACT_POLICY_VERSION_PROPOSED", policy_version_id: id}, error: null});
    expect(await manageContractPolicy({status: "idle"}, form({...template, ...delays}))).toEqual({status: "success"});
    expect(mocks.rpc).toHaveBeenCalledWith("create_contract_policy_version_v1", expect.objectContaining({p_payload: expect.objectContaining({clauses: {fr: "Clauses intégrales", ar: "البنود الكاملة", dispute_policy: {version: "LITIGE-1", response_hours: 48, urgent_response_hours: 8, correction_business_days: 3, review_business_days: 5, appeal_hours: 72}}})}));
  });
  it("refuses a template whose dispute delays are missing or not whole positive numbers", async () => {
    for (const invalid of [{}, {...delays, appealHours: "0"}, {...delays, responseHours: "1.5"}, {...delays, reviewBusinessDays: "3651"}]) expect(await manageContractPolicy({status: "idle"}, form({...template, ...invalid}))).toEqual({status: "error", reason: "VALIDATION"});
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("preserves overlap refusal", async () => {
    mocks.rpc.mockResolvedValue({data: null, error: {code: "55000", message: "COMMISSION_POLICY_EFFECTIVE_WINDOW_OVERLAP"}});
    expect(await manageContractPolicy({status: "idle"}, form({intent: "approve", policyId: id, reason: "Independent actual review", reviewConfirmed: "on"}))).toEqual({status: "error", reason: "OVERLAP"});
  });
  it("does not accept an arbitrary successful response as a decision", async () => {
    mocks.rpc.mockResolvedValue({data: {outcome: "REQUEST_TRACKED", policy_version_id: id}, error: null});
    expect(await manageContractPolicy({status: "idle"}, form({intent: "reject", policyId: id, reason: "Incomplete legal review"}))).toEqual({status: "error", reason: "FAILED"});
  });
});
