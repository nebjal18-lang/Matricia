import { describe,expect,it } from "vitest";
import { existsSync,readdirSync } from "node:fs";
import { join } from "node:path";
import { adminPathOf,buildAdminSections,resolveAdminLinkId,resolveAdminSection } from "./admin-sections";

const PAGES = join(process.cwd(), "app", "[locale]", "administration");
function pagePaths(folder = PAGES, prefix = ""): string[] {
  return readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory()).flatMap((entry) => {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    const child = join(folder, entry.name);
    return [...(existsSync(join(child, "page.tsx")) ? [path] : []), ...pagePaths(child, path)];
  });
}

describe("current menu entry", () => {
  const sections = buildAdminSections("fr", "?organizationId=abc");
  const spaces = ["providers", "qualification", "capacite", "franchises", "territoires", "gouvernance", "diagnostics", "demandes", "matching", "devis", "contrats", "avenants", "missions", "jalons", "documents", "messagerie", "litiges"];

  it("lights exactly one entry, in the section that is open, for every admin page", () => {
    const paths = pagePaths().filter((path) => !path.startsWith("[space]")).concat(spaces, spaces.map((space) => `${space}/1/modifier`), "securite/sessions");
    expect(paths.length).toBeGreaterThan(70);
    for (const path of paths) {
      const id = resolveAdminLinkId(sections, path);
      const section = sections.find((item) => item.links.some((link) => link.id === id));
      expect(id ?? (resolveAdminSection("home", path) === "volume" ? "volume" : null), path).not.toBeNull();
      if (section) expect(section.key, path).toBe(resolveAdminSection("home", path));
    }
  });

  it("keeps two pages of the same family apart", () => {
    expect(resolveAdminLinkId(sections, "fusion-organisations", null, "orgs")).toBe("merge");
    expect(resolveAdminLinkId(sections, "utilisateurs/acces", null, "users")).toBe("permissions");
    expect(resolveAdminLinkId(sections, "utilisateurs/42/roles", null, "users")).toBe("users");
    expect(resolveAdminLinkId(sections, "command-center", "exceptions")).toBe("exceptions");
    expect(adminPathOf("/ar/administration/finance?organizationId=abc#pnl")).toBe("finance");
  });

  it("gives every entry its own address", () => {
    const hrefs = sections.flatMap((section) => section.links.map((link) => link.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe("buildAdminSections (Gold Master §22.1)", () => {
  it("expose exactement les 7 rubriques imposées, dans l’ordre", () => {
    expect(buildAdminSections("fr", "").map((section) => section.label)).toEqual([
      "Vue générale",
      "Entreprises",
      "Business",
      "Abonnements",
      "Achats groupés",
      "Finance",
      "Administration",
    ]);
  });

  it("met « À traiter aujourd’hui » en premier lien de la vue générale", () => {
    const overview = buildAdminSections("fr", "")[0];
    expect(overview?.links[0]?.label).toBe("À traiter aujourd’hui");
    expect(overview?.links[0]?.href).toBe("/fr/administration/command-center");
  });

  it("rend visibles demandes, devis, contrats, missions et litiges dans Business", () => {
    const business = buildAdminSections("fr", "").find((section) => section.key === "business");
    expect(business?.links.map((link) => link.id)).toEqual(
      expect.arrayContaining(["demandes", "devis", "contrats", "missions", "litiges"]),
    );
  });

  it("expose exceptions, signalements, audit, impayés et P&L", () => {
    const sections = buildAdminSections("fr", "?organizationId=abc");
    const links = sections.flatMap((section) => section.links);
    expect(links.find((link) => link.id === "exceptions")?.href).toBe("/fr/administration/command-center?organizationId=abc&type=exceptions");
    expect(links.find((link) => link.id === "risk-flags")?.href).toBe("/fr/administration/command-center?organizationId=abc&type=signalements");
    expect(links.find((link) => link.id === "audit")?.href).toBe("/fr/administration/audit?organizationId=abc");
    expect(links.find((link) => link.id === "overdue")?.href).toBe("/fr/administration/finance?organizationId=abc#cloture");
    expect(links.find((link) => link.id === "pnl")?.href).toBe("/fr/administration/finance?organizationId=abc#pnl");
    expect(resolveAdminSection("pilot", "audit")).toBe("administration");
  });

  it("propage la requête sélectionnée et traduit en arabe", () => {
    const sections = buildAdminSections("ar", "?organizationId=abc");
    expect(sections[0]?.label).toBe("نظرة عامة");
    for (const section of sections) {
      expect(section.href.startsWith("/ar/")).toBe(true);
      for (const link of section.links) expect(link.href).toContain("organizationId=abc");
    }
  });

  it("n’a aucun identifiant de lien dupliqué", () => {
    const ids = buildAdminSections("fr", "").flatMap((section) => section.links.map((link) => `${section.key}:${link.id}`));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("resolveAdminSection", () => {
  it("déduit la rubrique depuis le chemin", () => {
    expect(resolveAdminSection("finance", "finance/abonnements")).toBe("subscriptions");
    expect(resolveAdminSection("finance", "finance/prestataires")).toBe("finance");
    expect(resolveAdminSection("finance", "achats-groupes")).toBe("volume");
    expect(resolveAdminSection("actors", "litiges/123")).toBe("business");
    expect(resolveAdminSection("pilot", "command-center")).toBe("overview");
    expect(resolveAdminSection("actors", "conformite-clients/abc")).toBe("companies");
  });

  it("retombe sur la clé historique quand le chemin est inconnu", () => {
    expect(resolveAdminSection("catalog")).toBe("business");
    expect(resolveAdminSection("settings", "inconnu")).toBe("administration");
    expect(resolveAdminSection("home")).toBe("overview");
  });
});
