import { describe, expect, it } from "vitest";
import { domainAnswersForSave, diagnosticStepId, diagnosticSteps, emptyDiagnostic, generalAnswersForSave, isDiagnosticComplete, parseStoredDiagnostic } from "./diagnostic-storage";

describe("public diagnostic storage v3", () => {
  it("migrates a v2 draft into the general review, shifting the step after the domain choice", () => {
    const result = parseStoredDiagnostic(JSON.stringify({ version: 2, expiresAt: 2_000, step: 3, answers: { goals: ["grow_sales"], team_size: "small" } }), 1_000);
    expect(result).toEqual({ version: 3, expiresAt: 2_000, step: 4, domain: "general", answers: { goals: ["grow_sales"], team_size: "small" }, domainAnswers: {} });
  });

  it("restores a valid v3 domain draft", () => {
    const raw = { version: 3, expiresAt: 2_000, step: 4, domain: "digital", answers: { sector: "commerce", team_size: "small" }, domainAnswers: { owner: "NO", kpi: "PARTIAL" } };
    expect(parseStoredDiagnostic(JSON.stringify(raw), 1_000)).toEqual(raw);
  });

  it.each([
    "not-json",
    JSON.stringify({ version: 1, expiresAt: 2_000, step: 1, answers: {} }),
    JSON.stringify({ version: 2, expiresAt: 500, step: 1, answers: {} }),
    JSON.stringify({ version: 2, expiresAt: 2_000, step: 99, answers: {} }),
    JSON.stringify({ version: 3, expiresAt: 500, step: 0, domain: null, answers: {}, domainAnswers: {} }),
    JSON.stringify({ version: 3, expiresAt: 2_000, step: 0, domain: "astrology", answers: {}, domainAnswers: {} }),
    JSON.stringify({ version: 3, expiresAt: 2_000, step: 40, domain: "digital", answers: {}, domainAnswers: {} }),
  ])("rejects corrupt, incompatible or expired drafts", (raw) => {
    expect(parseStoredDiagnostic(raw, 1_000)).toBeNull();
  });

  it("drops unknown keys, invalid options and follow-ups whose trigger is absent", () => {
    const result = parseStoredDiagnostic(JSON.stringify({
      version: 3, expiresAt: 2_000, step: 1, domain: "finance",
      answers: { goals: ["save_time"], sector: "space", secret: "value" },
      domainAnswers: { owner: "MAYBE", kpi: "NO", documentation: "NO", injected: "YES" },
    }), 1_000);
    expect(result?.answers).toEqual({ goals: ["save_time"] });
    expect(result?.domainAnswers).toEqual({ kpi: "NO" });
  });
});

describe("diagnostic branching", () => {
  it("asks only the domain choice and context before a domain is chosen", () => {
    expect(diagnosticSteps(emptyDiagnostic())).toEqual(["domain", "sector", "team_size"]);
  });

  it("keeps the short transversal trunk for the general review", () => {
    expect(diagnosticSteps({ domain: "general", domainAnswers: {} })).toEqual(["domain", "sector", "team_size", "goals", "priority_tracking", "sales_tracking", "backup_restore", "decision_trace", "next_action"]);
  });

  it("asks 5 catalogue questions per domain and at most 2 follow-ups on alarming answers", () => {
    expect(diagnosticSteps({ domain: "team", domainAnswers: { risks: "YES", incidents: "NO" } })).toHaveLength(8);
    expect(diagnosticSteps({ domain: "team", domainAnswers: { risks: "NO", incidents: "YES" } })).toEqual(["domain", "sector", "team_size", "owner", "kpi", "risks", "tools", "incidents", "documentation", "skills"]);
  });

  it("detects completion and maps a question to its step", () => {
    const state = { ...emptyDiagnostic(), domain: "digital" as const, step: 8, domainAnswers: { owner: "YES", kpi: "YES", risks: "YES", tools: "YES", incidents: "NO" } };
    expect(isDiagnosticComplete(state)).toBe(true);
    expect(diagnosticStepId(state, "tools")).toBe(6);
    expect(isDiagnosticComplete({ ...state, domainAnswers: { ...state.domainAnswers, incidents: "YES" } })).toBe(false);
  });

  it("only exposes v2-shaped answers for the general review save", () => {
    const answers = { sector: "commerce", team_size: "small", goals: ["save_time"], priority_tracking: "no", sales_tracking: "manual", backup_restore: "no", decision_trace: "no", next_action: "Organiser" };
    expect(generalAnswersForSave({ ...emptyDiagnostic(), domain: "general", answers })).toEqual(answers);
    expect(generalAnswersForSave({ ...emptyDiagnostic(), domain: "digital", answers })).toBeNull();
  });
});

describe("domain save payload", () => {
  it("serializes only the asked catalogue questions with the context", () => {
    const state = { ...emptyDiagnostic(), domain: "digital" as const, answers: { sector: "commerce", team_size: "small" }, domainAnswers: { owner: "NO", kpi: "YES", risks: "NO", tools: "PARTIAL", incidents: "NO", documentation: "PARTIAL" } };
    expect(domainAnswersForSave(state)).toEqual({ domain: "digital", sector: "commerce", team_size: "small", responses: state.domainAnswers });
  });

  it("refuses incomplete answers and the general review", () => {
    expect(domainAnswersForSave({ ...emptyDiagnostic(), domain: "digital", answers: { sector: "commerce", team_size: "small" }, domainAnswers: { owner: "NO" } })).toBeNull();
    expect(domainAnswersForSave({ ...emptyDiagnostic(), domain: "general", answers: { sector: "commerce", team_size: "small" } })).toBeNull();
  });
});
