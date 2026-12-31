import type { ComplianceStatus,SafeEvidence } from "./actions";

export type ComplianceStepId = "profile" | "documents" | "submit" | "decision";
export type ComplianceStepState = "done" | "current" | "todo" | "attention";
export type ComplianceStep = { id: ComplianceStepId; state: ComplianceStepState };

const REQUIRED_EVIDENCE: readonly SafeEvidence["type"][] = ["REGISTRATION_DOCUMENT", "REPRESENTATIVE_AUTHORITY", "TAX_DOCUMENT"];
const SUBMITTED: ReadonlySet<ComplianceStatus> = new Set(["UNDER_REVIEW", "QUESTION_REQUIRED", "RESPONSE_RECEIVED", "VERIFIED", "SUSPENDED"]);

/**
 * The client compliance file as four ordered steps (profile, documents,
 * submission, decision). Only the first unfinished step is "current"; a
 * rejected document or a Matricia question marks its step "attention".
 */
export function complianceSteps(input: {
  status: ComplianceStatus | null;
  profileVersion: number | null;
  evidence: readonly SafeEvidence[];
  /** Every required document is already received or verified in the vault. */
  documentsReady?: boolean;
}): ComplianceStep[] {
  const { status, profileVersion, evidence, documentsReady = false } = input;
  const byType = new Map(evidence.map((item) => [item.type, item.status]));
  const rejected = evidence.some((item) => item.status === "REJECTED");
  const documentsDone = REQUIRED_EVIDENCE.every((type) => byType.has(type) && byType.get(type) !== "REJECTED");
  const submitted = status !== null && SUBMITTED.has(status);
  const raw: Array<{ id: ComplianceStepId; done: boolean; attention: boolean }> = [
    { id: "profile", done: Boolean(profileVersion) || submitted, attention: status === "REJECTED" && !rejected },
    { id: "documents", done: documentsDone || documentsReady || (submitted && !rejected), attention: rejected },
    { id: "submit", done: submitted, attention: false },
    { id: "decision", done: status === "VERIFIED", attention: status === "QUESTION_REQUIRED" || status === "SUSPENDED" },
  ];
  let currentGiven = false;
  return raw.map(({ id, done, attention }) => {
    if (attention) { currentGiven = true; return { id, state: "attention" }; }
    if (done) return { id, state: "done" };
    if (!currentGiven) { currentGiven = true; return { id, state: "current" }; }
    return { id, state: "todo" };
  });
}
