import { describe, expect, it, vi } from "vitest";
import type { PrediagnosticRules } from "@matricia/prediagnostic-engine";
import rulesSource from "@matricia/prediagnostic-engine/rules/v1.json";

vi.mock("server-only", () => ({}));
vi.mock("@/modules/shared/lib/account-security/platform-access", () => ({ loadMyPlatformAccess: vi.fn(), hasPlatformRole: vi.fn() }));
import { prediagnosticRulesFailure, versionStatuses } from "./model";
import { prediagnosticRulesIssues, rulesWithThresholds } from "./repository";
import { formatSimulationAnswers, parseSimulationAnswers, simulatePrediagnostic } from "./simulate";

const rules = rulesSource as unknown as PrediagnosticRules;
const row = (version: number, decision: "APPROVED" | "REJECTED" | null, effectiveAt: string | null = null) => ({
  id: `00000000-0000-4000-8000-00000000000${version}`, version, contentHash: "0".repeat(64), effectiveFrom: "2026-12-01T00:00:00Z", reason: "Motif de test suffisant",
  proposedAt: "2026-12-01T00:00:00Z", proposedByMe: false,
  decision: decision ? { decision, effectiveAt, reason: "Décision de test", decidedAt: "2026-12-01T00:00:00Z", decidedByMe: false } : null,
});

describe("versionStatuses", () => {
  it("marks the latest effective approval as live and the others as superseded, scheduled, pending or refused", () => {
    const now = new Date("2026-12-07T12:00:00Z");
    const statuses = versionStatuses([
      row(1, "APPROVED", "2026-12-01T00:00:00Z"), row(2, "APPROVED", "2026-12-05T00:00:00Z"), row(3, "REJECTED"),
      row(4, "APPROVED", "2026-12-20T00:00:00Z"), row(5, null),
    ], now);
    expect(statuses.map((entry) => [entry.version, entry.status])).toEqual([[5, "PENDING"], [4, "SCHEDULED"], [3, "REJECTED"], [2, "APPROVED"], [1, "SUPERSEDED"]]);
  });
});

describe("prediagnosticRulesFailure", () => {
  it("maps database refusals to screen outcomes without exposing the message", () => {
    expect(prediagnosticRulesFailure({ code: "42501", message: "PREDIAGNOSTIC_SELF_APPROVAL_DENIED" })).toBe("SELF_APPROVAL");
    expect(prediagnosticRulesFailure({ code: "42501", message: "PREDIAGNOSTIC_RULES_DENIED" })).toBe("FORBIDDEN");
    expect(prediagnosticRulesFailure({ code: "22023", message: "PREDIAGNOSTIC_RULES_UNKNOWN_SERVICES" })).toBe("UNKNOWN_SERVICES");
    expect(prediagnosticRulesFailure({ code: "PT409" })).toBe("VERSION_CONFLICT");
    expect(prediagnosticRulesFailure({ code: "55000", message: "PREDIAGNOSTIC_RULES_ALREADY_DECIDED" })).toBe("ALREADY_DECIDED");
    expect(prediagnosticRulesFailure({ code: "55000", message: "PREDIAGNOSTIC_RULES_PENDING_EXISTS" })).toBe("PENDING_EXISTS");
    expect(prediagnosticRulesFailure({ code: "08006" })).toBe("UNAVAILABLE");
  });
});

describe("rules checks before a proposal", () => {
  it("accepts the published rules and a threshold change as the next version", () => {
    expect(prediagnosticRulesIssues(rules)).toEqual([]);
    const next = rulesWithThresholds(rules, { ...rules.thresholds, maxQuestions: 14 }, 2);
    expect(next.version).toBe(2);
    expect(next.thresholds.maxQuestions).toBe(14);
    expect(next.domains).toBe(rules.domains);
    expect(prediagnosticRulesIssues(next)).toEqual([]);
  });

  it("refuses inconsistent thresholds, unknown services and a foreign document", () => {
    expect(prediagnosticRulesIssues(rulesWithThresholds(rules, { ...rules.thresholds, minQuestions: 20, maxQuestions: 10 }, 2))).toContain("question limits invalid");
    const tampered = structuredClone(rules) as unknown as { domains: { questions: { options: { effects: { service: string }[] }[] }[] }[] };
    tampered.domains[0]!.questions[0]!.options[0]!.effects[0]!.service = "XX-UNKNOWN";
    expect(prediagnosticRulesIssues(tampered).some((issue) => issue.includes("unknown service XX-UNKNOWN"))).toBe(true);
    expect(prediagnosticRulesIssues({ schema: "autre", version: 2 })).toEqual(["schema, version or domains invalid"]);
  });
});

describe("simulator", () => {
  it("reads and writes the path carried in the URL, refusing free text", () => {
    expect(parseSimulationAnswers("ACC-S1:b,ACC-S3:UNKNOWN")).toEqual([{ question: "ACC-S1", option: "b" }, { question: "ACC-S3", option: "UNKNOWN" }]);
    expect(formatSimulationAnswers([{ question: "ACC-S1", option: "NONE" }])).toBe("ACC-S1:NONE");
    expect(parseSimulationAnswers("ACC-S1:texte libre")).toBeNull();
    expect(parseSimulationAnswers(undefined)).toEqual([]);
  });

  it("replays a path step by step with the scores behind each step", () => {
    const simulation = simulatePrediagnostic(rules, { domain: "finance", sector: "COMM", size: "TPE", answers: [{ question: "ACC-S1", option: "b" }] });
    expect(simulation.status).toBe("ok");
    expect(simulation.steps).toHaveLength(2);
    expect(simulation.steps[0]!.evaluation).toMatchObject({ kind: "question", question: { id: "ACC-S1" } });
    expect(simulation.steps[1]!.scores[0]).toMatchObject({ service: "ACC-CLEANUP" });
  });

  it("stops at an answer the rules do not offer at that point", () => {
    const simulation = simulatePrediagnostic(rules, { domain: "finance", sector: "COMM", size: "TPE", answers: [{ question: "ACC-S9", option: "a" }] });
    expect(simulation.status).toBe("invalid");
    expect(simulation.steps).toHaveLength(1);
  });
});
