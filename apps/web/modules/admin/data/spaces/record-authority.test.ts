import { describe, expect, it } from "vitest";
import { ADMIN_SPACE_IDS } from "./admin-nav";
import { administrationDecides, recordActions, recordRule } from "./record-authority";

const row = { id: "11111111-1111-4111-8111-111111111111", organizationId: "22222222-2222-4222-8222-222222222222" };

describe("who decides on a record", () => {
  it.each(ADMIN_SPACE_IDS)("%s: either the administration decides here, or the record names who does", (space) => {
    for (const locale of ["fr", "ar"] as const) {
      const actions = recordActions(locale, space, "", row);
      const decides = actions.some((action) => /\/(decision|consultation)$/u.test(action.href));
      expect(decides).toBe(administrationDecides(space));
      if (!decides && !actions.some((action) => action.primary)) expect(recordRule(locale, space)?.detail).toBeTruthy();
      for (const action of actions) expect(action.href.startsWith(`/${locale}/administration/`)).toBe(true);
    }
  });

  it("never offers a correction or a suspension the server cannot run", () => {
    for (const space of ADMIN_SPACE_IDS) {
      const hrefs = recordActions("fr", space, "", row).map((action) => action.href);
      expect(hrefs.some((href) => /\/(activation|activer|cycle|revue)$/u.test(href))).toBe(false);
      if (space !== "providers") expect(hrefs.some((href) => href.endsWith("/modifier"))).toBe(false);
    }
  });

  it("sends a client document to its compliance case", () => {
    const caseId = "33333333-3333-4333-8333-333333333333";
    expect(recordActions("fr", "documents", "", row, caseId).map((action) => action.href)).toContain(`/fr/administration/conformite-clients/${caseId}`);
    expect(recordActions("fr", "documents", "", row).some((action) => action.href.includes("conformite-clients"))).toBe(false);
  });
});
