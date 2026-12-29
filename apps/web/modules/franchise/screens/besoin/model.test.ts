import { describe, expect, it } from "vitest";
import { domainLabel, latestByKey, maxSituations, needCopy, needDomains, readSituations, type NeedQuestionRow } from "./model";

const row = (id: string, key: string, version: number): NeedQuestionRow => ({
  id, questionKey: key, version, domain: "finance", questionFr: "Question", questionAr: "سؤال", options: [], retired: false,
  reason: "Motif de test", proposedAt: "2026-12-21T10:00:00Z", decision: null, decisionReason: null,
});

describe("franchise need questions model", () => {
  it("keeps only the typed situations, in order", () => {
    const values: Record<string, string> = { situationFr1: "A", situationAr1: "أ", situationService1: "SVC_A", situationFr2: "B", situationAr2: "ب", situationService2: "SVC_B" };
    expect(readSituations((name) => values[name] ?? "")).toEqual([
      { fr: "A", ar: "أ", service_code: "SVC_A" },
      { fr: "B", ar: "ب", service_code: "SVC_B" },
    ]);
  });

  it("keeps a half-typed situation so that the database can refuse it", () => {
    expect(readSituations((name) => (name === "situationFr3" ? "Seul le français" : ""))).toEqual([{ fr: "Seul le français", ar: "", service_code: "" }]);
  });

  it("allows at most four situations", () => {
    expect(maxSituations).toBe(4);
    expect(readSituations(() => "x")).toHaveLength(4);
  });

  it("returns the newest row of each question", () => {
    const rows = [row("c", "retards", 2), row("b", "tresorerie", 1), row("a", "retards", 1)];
    expect(latestByKey(rows).map((entry) => entry.id)).toEqual(["c", "b"]);
  });

  it("labels every domain in French and Arabic", () => {
    for (const domain of needDomains) {
      expect(domainLabel(domain, "fr").length).toBeGreaterThan(2);
      expect(domainLabel(domain, "ar")).toMatch(/[\u0600-\u06FF]/u);
    }
  });

  it("explains the known database refusals in both languages", () => {
    for (const locale of ["fr", "ar"] as const) {
      const results = needCopy(locale).results;
      for (const code of ["FRANCHISE_NEED_QUESTION_DENIED", "FRANCHISE_NEED_QUESTION_MFA_REQUIRED", "INVALID_FRANCHISE_NEED_QUESTION", "FRANCHISE_NEED_QUESTION_PENDING_EXISTS", "ERROR"]) {
        expect(results[code]?.length ?? 0).toBeGreaterThan(10);
      }
    }
  });
});
