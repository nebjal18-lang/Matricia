import { describe, expect, it } from "vitest";
import { buildOrganizationFicheTabs, legacyClientFicheRedirect, parseOrganizationFicheTab } from "./organization-fiche-tabs";

const id = "11111111-1111-4111-8111-111111111111";

describe("buildOrganizationFicheTabs", () => {
  it("affiche les onglets selon les rôles de l’organisation", () => {
    const tabs = buildOrganizationFicheTabs("fr", "", { organizationId: id, roleCodes: ["CLIENT", "PROVIDER"], complianceCaseId: "case-1" });
    expect(tabs.map((tab) => tab.id)).toEqual(["synthese", "client", "sous-traitant", "conformite", "utilisateurs", "fusion"]);
    expect(tabs.find((tab) => tab.id === "sous-traitant")?.href).toBe(`/fr/administration/providers/${id}`);
    expect(tabs.find((tab) => tab.id === "conformite")?.href).toBe("/fr/administration/conformite-clients/case-1");
    expect(tabs.find((tab) => tab.id === "fusion")?.href).toBe(`/fr/administration/fusion-organisations?source=${id}`);
  });

  it("masque client, sous-traitant et conformité quand ils ne s’appliquent pas", () => {
    const tabs = buildOrganizationFicheTabs("ar", "?organizationId=x", { organizationId: id, roleCodes: [], complianceCaseId: null });
    expect(tabs.map((tab) => tab.id)).toEqual(["synthese", "utilisateurs", "fusion"]);
    expect(tabs[0]?.label).toBe("ملخص");
    expect(tabs[0]?.href).toBe(`/ar/administration/entreprises/${id}?organizationId=x`);
  });

  it("garde la requête sélectionnée sur l’onglet client", () => {
    const tabs = buildOrganizationFicheTabs("fr", "?organizationId=x", { organizationId: id, roleCodes: ["client"], complianceCaseId: null });
    expect(tabs.find((tab) => tab.id === "client")?.href).toBe(`/fr/administration/entreprises/${id}?organizationId=x&onglet=client`);
  });
});

describe("parseOrganizationFicheTab", () => {
  it("n’accepte que les onglets affichés dans la fiche", () => {
    expect(parseOrganizationFicheTab("client")).toBe("client");
    expect(parseOrganizationFicheTab("conformite")).toBe("synthese");
    expect(parseOrganizationFicheTab(undefined)).toBe("synthese");
    expect(parseOrganizationFicheTab(["client"])).toBe("synthese");
  });
});

describe("legacyClientFicheRedirect", () => {
  it("renvoie l’ancienne fiche client vers l’onglet Client", () => {
    expect(legacyClientFicheRedirect("fr", id, "")).toBe(`/fr/administration/entreprises/${id}?onglet=client`);
    expect(legacyClientFicheRedirect("ar", id, "?organizationId=x")).toBe(`/ar/administration/entreprises/${id}?organizationId=x&onglet=client`);
  });
});
