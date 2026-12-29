import { describe, expect, it } from "vitest";
import { complianceSteps } from "./checklist";

const all = [
  { type: "REGISTRATION_DOCUMENT", status: "PENDING" },
  { type: "REPRESENTATIVE_AUTHORITY", status: "PENDING" },
  { type: "TAX_DOCUMENT", status: "PENDING" },
] as const;

const states = (steps: ReturnType<typeof complianceSteps>) => steps.map((step) => step.state);

describe("complianceSteps", () => {
  it("starts with the profile as the only current step", () => {
    expect(states(complianceSteps({ status: null, profileVersion: null, evidence: [] }))).toEqual(["current", "todo", "todo", "todo"]);
  });

  it("moves to documents once the profile is saved, then to submission", () => {
    expect(states(complianceSteps({ status: "PROFILE_IN_PROGRESS", profileVersion: 1, evidence: [] }))).toEqual(["done", "current", "todo", "todo"]);
    expect(states(complianceSteps({ status: "DOCUMENTS_REQUIRED", profileVersion: 1, evidence: [...all] }))).toEqual(["done", "done", "current", "todo"]);
  });

  it("waits on the decision after submission and closes it when verified", () => {
    expect(states(complianceSteps({ status: "UNDER_REVIEW", profileVersion: 1, evidence: [...all] }))).toEqual(["done", "done", "done", "current"]);
    expect(states(complianceSteps({ status: "VERIFIED", profileVersion: 2, evidence: [...all] }))).toEqual(["done", "done", "done", "done"]);
  });

  it("flags a rejected document or a Matricia question", () => {
    const rejected = [{ type: "REGISTRATION_DOCUMENT", status: "REJECTED" }, all[1], all[2]] as const;
    expect(complianceSteps({ status: "DOCUMENTS_REQUIRED", profileVersion: 1, evidence: [...rejected] })[1]?.state).toBe("attention");
    expect(complianceSteps({ status: "QUESTION_REQUIRED", profileVersion: 1, evidence: [...all] })[3]?.state).toBe("attention");
  });
});
