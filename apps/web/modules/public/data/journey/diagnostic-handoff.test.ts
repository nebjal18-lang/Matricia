import { describe, expect, it } from "vitest";
import { resolvePublicNeedQuery } from "@/modules/public/data/need-intent/model";
import { computeDomainPriorities } from "./diagnostic-priorities";
import { buildDiagnosticHandoff, diagnosticNeedHandoff } from "./diagnostic-handoff";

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


const answers = {
  sector: "construction",
  team_size: "small",
  goals: ["control_costs", "grow_sales"],
  priority_tracking: "partial",
  sales_tracking: "manual",
  backup_restore: "no",
  decision_trace: "no",
  next_action: "Améliorer le suivi des devis et la rentabilité des chantiers.",
};
const stored = JSON.stringify({ version: 2, expiresAt: 2_000_000, step: 8, answers });

describe("diagnostic to need handoff", () => {
  it.each(["fr", "ar"] as const)("preserves the eight declared answers and selected sales priority in %s", (locale) => {
    const result = diagnosticNeedHandoff(stored, "sales", locale, 1_000_000);
    expect(result?.priority).toBe("sales");
    expect(result?.need).toContain(answers.next_action);
    expect(result?.need).toContain(locale === "fr" ? "Fiabiliser le suivi commercial" : "المتابعة التجارية");
    expect(result?.constraints).toContain(locale === "fr" ? "BTP, immobilier & aménagement" : "بناء وعقار وتهيئة");
    expect(result?.constraints).toContain(locale === "fr" ? "Maîtriser mes coûts" : "ضبط التكاليف");
    expect(result?.constraints).toContain(locale === "fr" ? "Développer mes ventes" : "تطوير المبيعات");
    expect(result?.constraints).toContain(locale === "fr" ? "Tableaux manuels" : "جداول يدوية");
    expect(result?.constraints).toContain(locale === "fr" ? "Rentabilité par chantier à mesurer" : "ربحية كل ورش يجب قياسها");
    expect(result?.questions).toEqual({ chantierCosts: true, quoteFollowup: true });
  });

  it("distinguishes sector from service and leaves profitability unverified", () => {
    const result = diagnosticNeedHandoff(stored, "organization", "fr", 1_000_000);
    expect(result?.need).toContain("Priorité choisie : Mieux structurer le suivi des priorités");
    expect(result?.constraints).toContain("coûts et marges non renseignés");
    expect(result).not.toHaveProperty("classification");
  });

  it("rejects missing, expired, incomplete or untriggered contexts", () => {
    expect(diagnosticNeedHandoff(null, "sales", "fr", 1_000_000)).toBeNull();
    expect(diagnosticNeedHandoff(stored, "sales", "fr", 2_000_000)).toBeNull();
    expect(diagnosticNeedHandoff(stored, "other", "fr", 1_000_000)).toBeNull();
    expect(diagnosticNeedHandoff(JSON.stringify({ version: 2, expiresAt: 2_000_000, step: 7, answers }), "sales", "fr", 1_000_000)).toBeNull();
    expect(diagnosticNeedHandoff(stored, "verify", "fr", 1_000_000)).toBeNull();
  });

  it("keeps different goals for the same sector and the same sales issue across sectors", () => {
    const make = (sector: string, goals: string[], salesTracking: string) => JSON.stringify({
      version: 2, expiresAt: 2_000_000, step: 8,
      answers: { ...answers, sector, goals, sales_tracking: salesTracking },
    });
    const costsOnly = diagnosticNeedHandoff(make("construction", ["control_costs"], "shared"), "organization", "fr", 1_000_000);
    const salesInBtp = diagnosticNeedHandoff(make("construction", ["grow_sales"], "manual"), "sales", "fr", 1_000_000);
    const salesInCommerce = diagnosticNeedHandoff(make("commerce", ["grow_sales"], "manual"), "sales", "fr", 1_000_000);
    expect(costsOnly?.constraints).toContain("Maîtriser mes coûts");
    expect(costsOnly?.constraints).not.toContain("Développer mes ventes");
    expect(salesInBtp?.constraints).toContain("BTP, immobilier & aménagement");
    expect(salesInCommerce?.constraints).toContain("Commerce & distribution");
    expect(salesInBtp?.priority).toBe(salesInCommerce?.priority);
    expect(salesInCommerce?.constraints).not.toContain("Rentabilité par chantier à mesurer");
    expect(salesInCommerce?.questions).toEqual({ chantierCosts: false, quoteFollowup: true });
  });
});
