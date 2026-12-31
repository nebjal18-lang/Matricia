import { describe,expect,it } from "vitest";
import { buildOrganizationFicheTabs,legacyClientFicheRedirect } from "./organization-fiche-tabs";

const id = "11111111-1111-4111-8111-111111111111";

describe("buildOrganizationFicheTabs", () => {
  it("affiche les onglets selon les rôles de l’organisation", () => {
    const tabs = buildOrganizationFicheTabs("fr", "", { organizationId: id, roleCodes: ["CLIENT", "PROVIDER"], complianceCaseId: "case-1" });
    expect(tabs.map((tab) => tab.id)).toEqual(["synthese", "sous-traitant", "conformite", "utilisateurs", "fusion"]);
    expect(tabs.find((tab) => tab.id === "sous-traitant")?.href).toBe(`/fr/administration/providers/${id}`);
    expect(tabs.find((tab) => tab.id === "conformite")?.href).toBe("/fr/administration/conformite-clients/case-1");
    expect(tabs.find((tab) => tab.id === "fusion")?.href).toBe(`/fr/administration/fusion-organisations?source=${id}`);
  });

  it("masque client, sous-traitant et conformité quand ils ne s’appliquent pas", () => {
    const tabs = buildOrganizationFicheTabs("ar", "?organizationId=x", { organizationId: id, roleCodes: [], complianceCaseId: null });
    expect(tabs.map((tab) => tab.id)).toEqual(["synthese", "utilisateurs", "fusion"]);
    expect(tabs[0]?.label).toBe("البطاقة");
    expect(tabs[0]?.href).toBe(`/ar/administration/entreprises/${id}?organizationId=x`);
  });

  it("garde la requête sélectionnée sur l’onglet conformité", () => {
    const tabs = buildOrganizationFicheTabs("fr", "?organizationId=x", { organizationId: id, roleCodes: ["client"], complianceCaseId: "case-1" });
    expect(tabs.find((tab) => tab.id === "conformite")?.href).toBe("/fr/administration/conformite-clients/case-1?organizationId=x");
  });
});

describe("legacyClientFicheRedirect", () => {
  it("renvoie l’ancienne fiche client vers la fiche unique", () => {
    expect(legacyClientFicheRedirect("fr", id, "")).toBe(`/fr/administration/entreprises/${id}`);
    expect(legacyClientFicheRedirect("ar", id, "?organizationId=x")).toBe(`/ar/administration/entreprises/${id}?organizationId=x`);
  });
});
