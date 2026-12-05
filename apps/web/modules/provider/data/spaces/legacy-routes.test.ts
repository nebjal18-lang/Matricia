import { describe, expect, it } from "vitest";
import { providerLegacyRedirect } from "./legacy-routes";

describe("providerLegacyRedirect", () => {
  it.each(["fr", "ar"] as const)("sends the questionnaire to the qualification page in %s", (locale) => {
    expect(providerLegacyRedirect(locale, "questionnaires", { organizationId: "org-1", session: "s-1" })).toBe(`/${locale}/sous-traitant/qualification?organizationId=org-1&session=s-1#questionnaire`);
  });

  it("merges purchases into Mode Client", () => {
    expect(providerLegacyRedirect("fr", "achats", { organizationId: "org-1" })).toBe("/fr/sous-traitant/mode-client?organizationId=org-1");
  });

  it("removes the provider dispute creation route", () => {
    expect(providerLegacyRedirect("ar", "litiges/nouveau", {})).toBe("/ar/sous-traitant/litiges");
  });

  it("drops unknown parameters and ignores current routes", () => {
    expect(providerLegacyRedirect("fr", "achats", { organizationId: "o", next: "https://evil.test" })).toBe("/fr/sous-traitant/mode-client?organizationId=o");
    expect(providerLegacyRedirect("fr", "missions", {})).toBeNull();
    expect(providerLegacyRedirect("fr", "litiges", {})).toBeNull();
  });
});
