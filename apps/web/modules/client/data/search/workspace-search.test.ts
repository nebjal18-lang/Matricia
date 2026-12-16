import { describe, expect, it } from "vitest";
import { matchesClientSearch, normalizeSearchQuery } from "@/modules/client/data/search/workspace-search";
import { buildClientNav, buildClientPrimaryNav, buildClientUtilityNav } from "@/modules/client/ui/client-nav";
import { clientDashboardCopy } from "@/modules/client/data/home/copy";

describe("Lot 0 — navigation et recherche Client", () => {
  it("conserve la nav maquette et ajoute le pilotage Gold Master", () => {
    const primary = buildClientPrimaryNav({ locale: "fr", selectedQuery: "?organizationId=abc" });
    const extra = buildClientUtilityNav({ locale: "fr", selectedQuery: "?organizationId=abc", env: { MATRICIA_OPEN_FEATURES: "ALL" } });
    expect(primary.map((item) => item.key)).toEqual([
      "home", "needs", "requests", "missions", "documents", "messages", "finance", "company", "disputes",
    ]);
    expect(extra.map((item) => item.key)).toEqual(["rewards", "favorites"]);
    expect(buildClientNav({ locale: "fr", selectedQuery: "", env: { MATRICIA_OPEN_FEATURES: "ALL" } })).toHaveLength(17);
    expect(buildClientNav({ locale: "fr", selectedQuery: "", env: {} })).toHaveLength(13);
    expect(buildClientNav({ locale: "fr", selectedQuery: "" }).find((item) => item.key === "contracts")?.href).toContain("/client/contrats");
    expect(primary.find((item) => item.key === "disputes")?.href).toContain("/client/litiges");
    expect(clientDashboardCopy.fr.navActions).toBe("À traiter");
    expect(clientDashboardCopy.fr.navNeeds).toBe("Bilan & priorités");
    expect(clientDashboardCopy.fr.navDisputes).toBe("Aide & litiges");
    expect(clientDashboardCopy.ar.navContracts).toBe("العقود");
  });

  it("filtre la recherche globale sans inventer de résultat court", () => {
    expect(normalizeSearchQuery("  devis  comparé ")).toBe("devis comparé");
    expect(matchesClientSearch("Devis à comparer", "de")).toBe(true);
    expect(matchesClientSearch("Devis à comparer", "x")).toBe(false);
    expect(matchesClientSearch("Mission ouverte", "contrat")).toBe(false);
  });
});
