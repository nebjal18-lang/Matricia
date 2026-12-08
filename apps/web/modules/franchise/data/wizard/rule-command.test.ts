import { describe, expect, it } from "vitest";
import { parseFranchiseRulePayload } from "@/modules/franchise/data/library/rule-payload";
import { buildRuleCommand } from "./rule-command";

const question = "11111111-1111-4111-8111-111111111111";
const complete = { questionVersionId: question, answer: "no", outcome: "ANOMALY_CRITICAL", titleFr: "Pas de site web", titleAr: "لا يوجد موقع ويب", clientTextFr: "Votre entreprise n'a pas encore de site web.", clientTextAr: "لا تملك مقاولتكم موقعاً إلكترونياً بعد." };
const context = { locale: "fr" as const, libraryId: "l", franchiseId: "f", idempotencyKey: "k", codeSuffix: "abc123" };

describe("buildRuleCommand", () => {
  it("produces a payload accepted by the governed rule parser", () => {
    const result = buildRuleCommand(complete, context);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.fields.ruleKey).toBe("R_PAS_DE_SITE_WEB_ABC123");
    const parsed = parseFranchiseRulePayload(result.fields.payload!, new Set([question]));
    expect(parsed?.actions[0]).toMatchObject({ type: "ANOMALY", target: "R_PAS_DE_SITE_WEB_ABC123", metadata: { severity: "CRITICAL", blocking: false } });
    expect(parsed?.condition_ast).toEqual({ group: "AND", conditions: [{ operator: "EQ", question_version_id: question, value: false }] });
  });

  it("maps an expert review without a target", () => {
    const result = buildRuleCommand({ ...complete, outcome: "HUMAN_REVIEW" }, context);
    if (result.status !== "ready") throw new Error("expected ready");
    expect(parseFranchiseRulePayload(result.fields.payload!, new Set([question]))?.actions[0]?.type).toBe("HUMAN_REVIEW");
  });

  it("blocks an incomplete assistant", () => {
    expect(buildRuleCommand({ ...complete, clientTextAr: "" }, context)).toEqual({ status: "blocked", reason: "INCOMPLETE" });
  });
});
