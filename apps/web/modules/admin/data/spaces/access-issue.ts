export type AdminAccessIssueKind = "MFA_REQUIRED" | "ROLE_MISSING" | "CONFIGURATION" | "UNAVAILABLE";

type ErrorLike = { code?: string | null; message?: string | null; details?: string | null; hint?: string | null } | null | undefined;

/** Classe une erreur de lecture serveur en cause actionnable pour l'administrateur. */
export function classifyAdminAccessIssue(error: ErrorLike, fallback: AdminAccessIssueKind = "UNAVAILABLE"): AdminAccessIssueKind {
  if (!error) return fallback;
  const text = `${error.code ?? ""} ${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();
  if (/(?:^|[^a-z])(?:aal2|mfa)(?:[^a-z]|$)|second[_ ]factor|step[_ -]?up/u.test(text)) return "MFA_REQUIRED";
  if (error.code === "42501" || /forbidden|permission denied|not authorized|insufficient[_ ]privilege|access[_ ]denied/u.test(text)) return "ROLE_MISSING";
  if (error.code === "P0002" || error.code === "PGRST116" || /not[_ ]configured|no[_ ]active|missing[_ ]configuration|library[_ ]required|not[_ ]found/u.test(text)) return "CONFIGURATION";
  return fallback;
}

/** Les motifs de lecture existants (FORBIDDEN, MFA_REQUIRED…) vers la cause affichée. */
export function adminAccessIssueFromReason(reason: string | null | undefined): AdminAccessIssueKind {
  switch ((reason ?? "").toUpperCase()) {
    case "MFA_REQUIRED":
    case "AAL2_REQUIRED":
      return "MFA_REQUIRED";
    case "FORBIDDEN":
    case "UNAUTHORIZED":
      return "ROLE_MISSING";
    case "NOT_FOUND":
    case "NOT_CONFIGURED":
      return "CONFIGURATION";
    default:
      return "UNAVAILABLE";
  }
}
