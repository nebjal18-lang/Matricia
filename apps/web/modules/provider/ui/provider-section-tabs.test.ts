import { describe, expect, it } from "vitest";
import { buildProviderSectionTabs, currentProviderTabPath, providerSectionOf } from "./provider-nav";

describe("provider section tabs", () => {
  it("groups dossier, services, documents, reputation and company pages under Mon entreprise", () => {
    const { tabs, label } = buildProviderSectionTabs("fr", "?organizationId=org", "reputation");
    expect(label).toBe("Mon entreprise");
    for (const key of ["reputation", "documents", "qualify", "services", "company", "settings"] as const) expect(providerSectionOf[key]).toBe("company");
    expect(tabs.map((tab) => tab.path)).toEqual([
      "sous-traitant/qualification",
      "sous-traitant/services",
      "sous-traitant/documents",
      "sous-traitant/reputation",
      "sous-traitant/entreprise",
      "sous-traitant/parametres",
      "sous-traitant/mode-client",
    ]);
    for (const tab of tabs) expect(tab.href).toContain("organizationId=org");
  });

  it("puts marketing and client invitations in their own section, Développer mon activité", () => {
    for (const key of ["marketing", "inviteClient"] as const) expect(providerSectionOf[key]).toBe("growth");
    const { tabs, label } = buildProviderSectionTabs("fr", "", "marketing");
    expect(label).toBe("Développer mon activité");
    expect(tabs.map((tab) => tab.path)).toEqual(["sous-traitant/marketing", "sous-traitant/inviter-client"]);
  });

  it("groups the company pages and keeps Mode Client inside them", () => {
    const { tabs } = buildProviderSectionTabs("ar", "", "settings");
    expect(providerSectionOf.settings).toBe("company");
    expect(tabs.map((tab) => tab.path)).toContain("sous-traitant/mode-client");
    expect(tabs.every((tab) => tab.href.startsWith("/ar/"))).toBe(true);
  });

  it("selects the most specific tab for nested paths", () => {
    const { tabs } = buildProviderSectionTabs("fr", "", "qualify");
    expect(currentProviderTabPath(tabs, "qualify", "/fr/sous-traitant/qualification/certifications?page=2")).toBe("sous-traitant/qualification");
    expect(currentProviderTabPath(tabs, "qualify", "/fr/sous-traitant/identite")).toBe("sous-traitant/qualification");
    expect(currentProviderTabPath(tabs, "documents", "/fr/sous-traitant/documents")).toBe("sous-traitant/documents");
    expect(currentProviderTabPath(tabs, "qualify", "/fr/sous-traitant/qualification")).toBe("sous-traitant/qualification");
    expect(currentProviderTabPath(tabs, "reputation", undefined)).toBe("sous-traitant/reputation");
  });

  it("splits billing into client collections and what is owed to Matricia", () => {
    const { tabs, label } = buildProviderSectionTabs("fr", "", "billing");
    expect(label).toBe("Facturation");
    expect(tabs.map((tab) => tab.label)).toEqual(["Mes encaissements", "Ce que je dois à Matricia"]);
    for (const page of ["pre-releve", "factures-matricia", "echeancier", "commissions"]) {
      expect(currentProviderTabPath(tabs, "billing", `/fr/sous-traitant/facturation/${page}`)).toBe("sous-traitant/facturation/pre-releve");
    }
    expect(currentProviderTabPath(tabs, "billing", "/fr/sous-traitant/facturation")).toBe("sous-traitant/facturation");
    expect(currentProviderTabPath(tabs, "billing", "/fr/sous-traitant/facturation/abc-invoice")).toBe("sous-traitant/facturation");
  });

  it("has no tab row for single-page sections", () => {
    expect(buildProviderSectionTabs("fr", "", "messages").tabs).toEqual([]);
  });
});
