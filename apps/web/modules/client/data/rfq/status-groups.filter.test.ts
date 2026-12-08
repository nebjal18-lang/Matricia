import { describe, expect, it } from "vitest";
import { clientRequestStatusFilterGroups } from "./status-groups";

describe("clientRequestStatusFilterGroups", () => {
  it("retire « Aucun prestataire disponible » de la liste des statuts filtrables", () => {
    const statuses = clientRequestStatusFilterGroups("fr").flatMap((group) => group.statuses);
    expect(statuses).not.toContain("NO_PROVIDER_AVAILABLE");
    expect(statuses).toContain("CONTRACTED");
  });
  it("ne renvoie aucun groupe vide", () => {
    for (const locale of ["fr", "ar"] as const) {
      expect(clientRequestStatusFilterGroups(locale).every((group) => group.statuses.length > 0)).toBe(true);
    }
  });
});
