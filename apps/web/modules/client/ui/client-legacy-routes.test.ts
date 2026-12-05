import { describe, expect, it } from "vitest";
import { clientApprovalsPath, resolveLegacyClientActionsRedirect } from "./client-legacy-routes";

describe("legacy client routes", () => {
  it("sends the former action page to the home inbox, keeping the organization", () => {
    expect(resolveLegacyClientActionsRedirect("fr", { organizationId: "org-1" })).toBe("/fr/tableau-de-bord?organizationId=org-1#a-traiter");
    expect(resolveLegacyClientActionsRedirect("ar", {})).toBe("/ar/tableau-de-bord#a-traiter");
  });

  it("sends approval links to the approvals page of Mon entreprise", () => {
    expect(resolveLegacyClientActionsRedirect("fr", { organizationId: "org-1", approvalPage: "3" })).toBe("/fr/organisation/approbations?organizationId=org-1&approvalPage=3");
    expect(resolveLegacyClientActionsRedirect("fr", { view: "approvals" })).toBe("/fr/organisation/approbations");
    expect(resolveLegacyClientActionsRedirect("fr", { approvalPage: "abc" })).toBe("/fr/tableau-de-bord#a-traiter");
  });

  it("omits the first approval page from the URL", () => {
    expect(clientApprovalsPath("ar", { organizationId: "o", approvalPage: 1 })).toBe("/ar/organisation/approbations?organizationId=o");
  });
});
