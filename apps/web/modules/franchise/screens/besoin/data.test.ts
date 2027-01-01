import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const calls: { table: string; method: string; args: unknown[] }[] = [];
const answers: Record<string, { data: unknown; error: unknown }> = {};
function query(table: string) {
  const builder: Record<string, unknown> = {
    then: (resolve: (value: unknown) => unknown) => Promise.resolve(answers[table] ?? { data: [], error: null }).then(resolve),
  };
  for (const method of ["select", "eq", "is", "in", "order", "limit"]) {
    builder[method] = (...args: unknown[]) => { calls.push({ table, method, args }); return builder; };
  }
  return builder;
}
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ from: query }) }));

import { loadNeedQuestions, loadPendingNeedQuestions } from "./data";

const franchiseId = "11111111-1111-4111-8111-111111111111";
const version = (index: number, decision: { decision: "APPROVED" | "REJECTED"; reason: string } | null) => ({
  id: `22222222-2222-4222-8222-${String(index).padStart(12, "0")}`, franchise_id: franchiseId, question_key: `key-${index}`, version: 1,
  domain_id: "finance", question_fr: `Question ${index}`, question_ar: `سؤال ${index}`, options: [], is_retired: false,
  reason: "Motif de test", proposed_at: "2026-12-30T07:25:07Z", franchise_need_question_decisions: decision,
});

beforeEach(() => { calls.length = 0; for (const key of Object.keys(answers)) delete answers[key]; });

describe("franchise need questions, reading", () => {
  it("keeps every decision when the franchise has hundreds of versions, without a list of ids in the address", async () => {
    answers.franchise_need_question_versions = { data: Array.from({ length: 300 }, (_, index) => version(index, { decision: "APPROVED", reason: "Utile" })), error: null };
    const rows = await loadNeedQuestions(franchiseId);
    expect(rows).toHaveLength(300);
    expect(rows?.every((row) => row.decision === "APPROVED" && row.decisionReason === "Utile")).toBe(true);
    expect(calls.some((call) => call.method === "in")).toBe(false);
  });

  it("asks the database for undecided proposals only", async () => {
    answers.franchise_need_question_versions = { data: [version(1, null)], error: null };
    answers.franchises = { data: [{ id: franchiseId, operator_code: "OP", territory_code: "CASA" }], error: null };
    const rows = await loadPendingNeedQuestions();
    expect(calls).toContainEqual({ table: "franchise_need_question_versions", method: "is", args: ["franchise_need_question_decisions", null] });
    expect(rows).toMatchObject([{ questionFr: "Question 1", decision: null, franchise: { operatorCode: "OP", territoryCode: "CASA" } }]);
  });

  it("reports a failed read instead of an empty list", async () => {
    answers.franchise_need_question_versions = { data: null, error: { code: "414" } };
    expect(await loadNeedQuestions(franchiseId)).toBeNull();
    expect(await loadPendingNeedQuestions()).toBeNull();
  });
});
