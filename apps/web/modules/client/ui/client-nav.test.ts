import { describe, expect, it } from "vitest";
import { buildClientNav, buildClientPrimaryNav, buildClientSectionTabs, buildClientUtilityNav, clientNavEntryFor, clientSectionTabFor } from "./client-nav";

describe("client navigation", () => {
  it("has the 8 menu entries of the mockup in FR and AR", () => {
    for (const locale of ["fr", "ar"] as const) {
      const items = buildClientPrimaryNav({ locale, selectedQuery: "" });
      expect(items.map((item) => item.key)).toEqual(["home", "needs", "requests", "missions", "documents", "messages", "finance", "company"]);
      expect(items.every((item) => item.label.trim().length > 0)).toBe(true);
    }
    expect(buildClientPrimaryNav({ locale: "fr", selectedQuery: "" }).map((item) => item.label)).toContain("Bilan & priorités");
    expect(buildClientUtilityNav({ locale: "fr", selectedQuery: "" }).map((item) => item.key)).toEqual(["disputes", "rewards", "favorites"]);
  });

  it("highlights the parent entry of merged pages", () => {
    expect(clientNavEntryFor("credits")).toBe("finance");
    expect(clientNavEntryFor("contracts")).toBe("missions");
    expect(clientNavEntryFor("actions")).toBe("home");
    expect(clientNavEntryFor("documents")).toBe("documents");
  });

  it("builds Finances and Projets tabs with the organization query", () => {
    const finance = buildClientSectionTabs({ locale: "fr", selectedQuery: "?organizationId=o", active: "memberBoxes" });
    expect(finance.map((tab) => tab.label)).toEqual(["Factures", "Abonnement", "Crédits & Box", "Achats groupés"]);
    expect(finance[2]?.href).toBe("/fr/client/credits?organizationId=o");
    expect(clientSectionTabFor("memberBoxes")).toBe("credits");
    expect(buildClientSectionTabs({ locale: "ar", selectedQuery: "", active: "portfolio" }).map((tab) => tab.href)).toEqual(["/ar/client/missions", "/ar/client/contrats", "/ar/client/portefeuille"]);
    expect(buildClientSectionTabs({ locale: "fr", selectedQuery: "", active: "documents" })).toEqual([]);
  });

  it("keeps every former page reachable for language switching", () => {
    const keys = buildClientNav({ locale: "fr", selectedQuery: "" }).map((item) => item.key);
    for (const key of ["contracts", "portfolio", "credits", "memberBoxes", "volume", "subscription", "favorites", "rewards"] as const) expect(keys).toContain(key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
