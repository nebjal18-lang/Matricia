import { describe, expect, it } from "vitest";
import { resolvePublicNeedQuery } from "@/modules/public/data/need-intent/model";
import { buildDiagnosticHandoff } from "./diagnostic-handoff";
import { computeDomainPriorities } from "./diagnostic-priorities";

describe("domain priorities", () => {
  it("returns at most 3 priorities ordered by severity, with the catalogue chain", () => {
    const priorities = computeDomainPriorities("digital", { owner: "NO", kpi: "PARTIAL", risks: "NO", tools: "PARTIAL", incidents: "YES", documentation: "NO", skills: "NO" });
    expect(priorities).toHaveLength(3);
    expect(priorities.map((priority) => priority.key)).toEqual(["owner", "risks", "incidents"]);
    expect(priorities[0]).toMatchObject({ severity: "high", library: "IT", anomalyCode: "ANOM-IT-BASE-OWNER", riskCode: "RISK-IT-BASE-OWNER", recommendationCode: "REC-IT-BASE-OWNER", sources: [{ catalogQuestionId: "Q-DIAG-IT-BASE-02", answer: "NO" }] });
  });

  it("weights by team size without changing the questions", () => {
    expect(computeDomainPriorities("team", { owner: "NO" }, "solo")[0]?.severity).toBe("medium");
    expect(computeDomainPriorities("team", { kpi: "PARTIAL" }, "large")[0]?.severity).toBe("medium");
    expect(computeDomainPriorities("team", { kpi: "PARTIAL" }, "small")[0]?.severity).toBe("low");
  });

  it("adds a verification priority for unknown answers and none for healthy answers", () => {
    expect(computeDomainPriorities("quality", { owner: "YES", kpi: "YES", risks: "YES", tools: "YES", incidents: "NO" })).toEqual([]);
    const verify = computeDomainPriorities("quality", { owner: "UNKNOWN", tools: "UNKNOWN" });
    expect(verify).toEqual([expect.objectContaining({ key: "verify", severity: "verify", anomalyCode: null })]);
    expect(verify[0]?.sources.map((source) => source.catalogQuestionId)).toEqual(["Q-DIAG-QHSE-BASE-02", "Q-DIAG-QHSE-BASE-07"]);
  });

  it("ignores follow-up answers whose trigger is not met", () => {
    expect(computeDomainPriorities("finance", { risks: "YES", documentation: "NO" })).toEqual([]);
  });

  it("attributes grouped-domain priorities to the right library", () => {
    expect(computeDomainPriorities("customers", { tools: "NO" })[0]?.library).toBe("COM");
    expect(computeDomainPriorities("customers", { owner: "NO" })[0]?.library).toBe("SALES");
  });
});

describe("diagnostic handoff to /besoin", () => {
  it("prefills the library of the main priority and a need summary that /besoin accepts", () => {
    for (const locale of ["fr", "ar"] as const) {
      const handoff = buildDiagnosticHandoff(locale, { domain: "operations", domainAnswers: { risks: "NO" } });
      expect(handoff.library).toBe("BTP");
      const url = new URL(handoff.href, "https://matricia.test");
      expect(url.pathname).toBe(`/${locale}/besoin`);
      expect(url.searchParams.get("source")).toBe("diagnostic");
      const resolved = resolvePublicNeedQuery({ q: url.searchParams.get("q") ?? "", library: url.searchParams.get("library") ?? "" }, locale);
      expect(resolved.invalidSelection).toBe(false);
      expect(resolved.classification?.libraryCode).toBe("BTP");
      expect(resolved.initialNeed).toBe(handoff.need);
      expect(handoff.need.length).toBeLessThanOrEqual(500);
    }
  });

  it("falls back to the primary library when nothing is alarming", () => {
    expect(buildDiagnosticHandoff("fr", { domain: "legal_risk", domainAnswers: {} }).library).toBe("LEGAL");
  });

  it("keeps the general review handoff without a library", () => {
    expect(buildDiagnosticHandoff("fr", { domain: "general", domainAnswers: {}, generalPriority: "sales" }).href).toBe("/fr/besoin?source=diagnostic&priority=sales");
  });
});
