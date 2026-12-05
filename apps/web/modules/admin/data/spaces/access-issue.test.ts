import { describe, expect, it } from "vitest";
import { adminAccessIssueFromReason, classifyAdminAccessIssue } from "./access-issue";

describe("classifyAdminAccessIssue", () => {
  it("détecte l'authentification renforcée manquante", () => {
    expect(classifyAdminAccessIssue({ code: "42501", message: "AAL2 required" })).toBe("MFA_REQUIRED");
    expect(classifyAdminAccessIssue({ message: "mfa_required" })).toBe("MFA_REQUIRED");
  });
  it("détecte un rôle manquant", () => {
    expect(classifyAdminAccessIssue({ code: "42501", message: "forbidden" })).toBe("ROLE_MISSING");
    expect(classifyAdminAccessIssue({ message: "permission denied for function x" })).toBe("ROLE_MISSING");
  });
  it("détecte une configuration absente", () => {
    expect(classifyAdminAccessIssue({ code: "P0002", message: "no rows" })).toBe("CONFIGURATION");
  });
  it("retombe sur indisponible", () => {
    expect(classifyAdminAccessIssue({ code: "08006", message: "connection failure" })).toBe("UNAVAILABLE");
    expect(classifyAdminAccessIssue(null)).toBe("UNAVAILABLE");
  });
  it("convertit les motifs existants", () => {
    expect(adminAccessIssueFromReason("FORBIDDEN")).toBe("ROLE_MISSING");
    expect(adminAccessIssueFromReason("MFA_REQUIRED")).toBe("MFA_REQUIRED");
    expect(adminAccessIssueFromReason("UNAVAILABLE")).toBe("UNAVAILABLE");
  });
});
