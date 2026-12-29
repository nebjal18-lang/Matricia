import { describe, expect, it } from "vitest";
import {
  buildFranchiseNav,
  buildFranchiseSectionTabs,
  FRANCHISE_ROUTE_BY_PAGE,
  FRANCHISE_SECTION_PAGES,
  franchiseLegacyRedirect,
  franchiseSectionOf,
  type FranchiseNavKey,
} from "./franchise-nav";

const allPages = Object.keys(FRANCHISE_ROUTE_BY_PAGE) as FranchiseNavKey[];

describe("franchise menu", () => {
  it.each(["fr", "ar"] as const)("exposes 10 entries with distinct labels, Finance included (%s)", (locale) => {
    const nav = buildFranchiseNav(locale, "");
    expect(nav).toHaveLength(10);
    expect(new Set(nav.map((item) => item.label)).size).toBe(10);
    expect(nav.map((item) => item.key)).toEqual(["home", "library", "submissions", "network", "requests", "supervision", "marketing", "messages", "finance", "mandate"]);
  });

  it("keeps the selected mandate query on every entry", () => {
    for (const item of buildFranchiseNav("fr", "?franchiseId=f1")) expect(item.href).toMatch(/\?franchiseId=f1$/);
  });

  it("places every page in exactly one section", () => {
    for (const page of allPages) {
      const owners = Object.values(FRANCHISE_SECTION_PAGES).filter((pages) => pages.includes(page));
      expect(owners, page).toHaveLength(1);
    }
  });

  it("highlights the owning section of grouped pages", () => {
    expect(franchiseSectionOf("rules")).toBe("library");
    expect(franchiseSectionOf("followups")).toBe("requests");
    expect(franchiseSectionOf("performance")).toBe("supervision");
    expect(franchiseSectionOf("finance")).toBe("finance");
    expect(franchiseSectionOf("documents")).toBe("mandate");
  });

  it("shows section tabs only for grouped sections", () => {
    expect(buildFranchiseSectionTabs("fr", "", "home")).toEqual([]);
    expect(buildFranchiseSectionTabs("fr", "", "marketing")).toEqual([]);
    const tabs = buildFranchiseSectionTabs("ar", "?franchiseId=f1", "governance");
    expect(tabs.map((tab) => tab.href)).toEqual([
      "/ar/franchise/perimetre?franchiseId=f1",
      "/ar/franchise/gouvernance?franchiseId=f1",
      "/ar/franchise/documents?franchiseId=f1",
    ]);
  });
});

describe("franchise legacy redirects", () => {
  it("sends the former network URL to the professional network, keeping the query", () => {
    expect(franchiseLegacyRedirect("fr", ["reseau"], { franchiseId: "f1", q: "plomb" })).toBe("/fr/franchise/fournisseurs?franchiseId=f1&q=plomb");
  });

  it("keeps sub-pages and repeated query values", () => {
    expect(franchiseLegacyRedirect("ar", ["reseau", "qualifies"], { tag: ["a", "b"], empty: undefined })).toBe("/ar/franchise/fournisseurs/qualifies?tag=a&tag=b");
  });

  it("encodes sub-page segments", () => {
    expect(franchiseLegacyRedirect("fr", ["reseau", "a b"], {})).toBe("/fr/franchise/fournisseurs/a%20b");
  });

  it("leaves current URLs untouched", () => {
    expect(franchiseLegacyRedirect("fr", ["fournisseurs"], {})).toBeNull();
    expect(franchiseLegacyRedirect("fr", [], {})).toBeNull();
  });
});
