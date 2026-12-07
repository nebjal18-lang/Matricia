import { describe, expect, it } from "vitest";
import { buildServiceCommand } from "./service-command";

const complete = { subcategoryId: "11111111-1111-4111-8111-111111111111", nameFr: "Audit marketing", nameAr: "تدقيق تسويقي", descriptionFr: "Un audit complet de votre marketing local.", descriptionAr: "تدقيق شامل لتسويقكم المحلي في المدينة.", deliverablesFr: "Rapport", deliverablesAr: "تقرير" };
const context = { locale: "fr" as const, libraryId: "l", franchiseId: "f", idempotencyKey: "k", correlationId: "c", codeSuffix: "abc123", subcategoryIds: new Set(["11111111-1111-4111-8111-111111111111"]) };

describe("buildServiceCommand", () => {
  it("maps a complete assistant to the governed fields with a derived code", () => {
    const result = buildServiceCommand(complete, context);
    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.fields.code).toBe("S_AUDIT_MARKETING_ABC123");
    expect(result.fields.code).toMatch(/^[A-Z][A-Z0-9_-]{1,79}$/u);
    expect(result.fields.deliverablesAr).toBe("تقرير");
  });

  it("blocks an incomplete assistant", () => {
    expect(buildServiceCommand({ ...complete, deliverablesAr: "" }, context)).toEqual({ status: "blocked", reason: "INCOMPLETE" });
  });

  it("refuses a category outside the mandate", () => {
    expect(buildServiceCommand({ ...complete, subcategoryId: "22222222-2222-4222-8222-222222222222" }, context)).toEqual({ status: "blocked", reason: "VALIDATION" });
  });
});
