export type ConditionsFailure =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "CONFLICT"
  | "PENDING_EXISTS"
  | "ALREADY_AGREED"
  | "ALREADY_DECIDED"
  | "PROPOSAL_CHANGED"
  | "VERSION_OUTDATED"
  | "CONFIRMATION_REQUIRED"
  | "EVIDENCE_REQUIRED"
  | "FAILED";

export type ConditionsActionState = { status: "idle" } | { status: "success"; outcome: string } | { status: "error"; reason: ConditionsFailure };
