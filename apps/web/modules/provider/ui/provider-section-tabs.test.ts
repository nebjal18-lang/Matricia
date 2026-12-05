import { describe, expect, it } from "vitest";
import { buildProviderSectionTabs, currentProviderTabPath, providerSectionOf } from "./provider-nav";

describe("provider section tabs", () => {
  it("groups the professional profile pages under one menu entry", () => {
    const { tabs } = buildProviderSectionTabs("fr", "?organizationId=org", "reputation");
    expect(providerSectionOf.reputation).toBe("profile");
    expect(tabs.map((tab) => tab.path)).toEqual([
      "sous-traitant/qualification",
      "sous-traitant/services",
      "sous-traitant/qualification/certifications",
      "sous-traitant/identite",
      "sous-traitant/reputation",
    ]);
    for (const tab of tabs) expect(tab.href).toContain("organizationId=org");
  });

  it("groups the company pages and keeps Mode Client inside them", () => {
    const { tabs } = buildProviderSectionTabs("ar", "", "settings");
    expect(providerSectionOf.settings).toBe("company");
    expect(tabs.map((tab) => tab.path)).toContain("sous-traitant/mode-client");
    expect(tabs.every((tab) => tab.href.startsWith("/ar/"))).toBe(true);
  });

  it("selects the most specific tab for nested paths", () => {
    const { tabs } = buildProviderSectionTabs("fr", "", "qualify");
    expect(currentProviderTabPath(tabs, "qualify", "/fr/sous-traitant/qualification/certifications?page=2")).toBe("sous-traitant/qualification/certifications");
    expect(currentProviderTabPath(tabs, "qualify", "/fr/sous-traitant/qualification")).toBe("sous-traitant/qualification");
    expect(currentProviderTabPath(tabs, "reputation", undefined)).toBe("sous-traitant/reputation");
  });

  it("has no tab row for single-page sections", () => {
    expect(buildProviderSectionTabs("fr", "", "messages").tabs).toEqual([]);
  });
});
