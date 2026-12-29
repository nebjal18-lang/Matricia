import { describe, expect, it } from "vitest";
import { isArchivedOrganizationStatus, selectAdminOrganizations } from "./selectable-organizations";

type Row = { id: string; name: string; status?: string };
const opts = { id: (r: Row) => r.id, testAccounts: { ids: ["2", "3", "4", "5"], names: [] }, status: (r: Row) => r.status };

describe("selectAdminOrganizations", () => {
  const rows: Row[] = [
    { id: "1", name: "Matricia Baseline Development", status: "ACTIVE" },
    { id: "2", name: "Lot2 Client 04E70DC4A915", status: "ACTIVE" },
    { id: "3", name: "TEST local franchise CRM", status: "ARCHIVED" },
    { id: "4", name: "P05 E2E A 565fe489-4f54-4693-a949-b5f5a62af61b" },
    { id: "5", name: "GM25 local 0508366b-86b8-4a47-8120-d5980d029a75" },
    { id: "6", name: "Atlas Conseil SARL", status: "ARCHIVED" },
    { id: "7", name: "Cabinet Benali", status: "ACTIVE" },
  ];

  it("exclut comptes de test cochés et archivées par défaut", () => {
    const result = selectAdminOrganizations(rows, opts);
    expect(result.visible.map((r) => r.id)).toEqual(["1", "7"]);
    expect(result.hiddenArchived).toBe(2);
    expect(result.hiddenFixtures).toBe(3);
  });

  it("garde l'organisation sélectionnée même archivée ou de test", () => {
    expect(selectAdminOrganizations(rows, { ...opts, selectedId: "3" }).visible.map((r) => r.id)).toContain("3");
  });

  it("affiche les données de test sur demande explicite mais jamais les archivées", () => {
    const ids = selectAdminOrganizations(rows, { ...opts, includeFixtures: true }).visible.map((r) => r.id);
    expect(ids).toEqual(["1", "2", "4", "5", "7"]);
  });

  it("ne masque aucune organisation sur son seul nom", () => {
    const result = selectAdminOrganizations(rows, { ...opts, testAccounts: undefined });
    expect(result.visible.map((r) => r.id)).toEqual(["1", "2", "4", "5", "7"]);
    expect(result.hiddenFixtures).toBe(0);
  });

  it("reconnaît les statuts archivés", () => {
    expect(isArchivedOrganizationStatus("ARCHIVED")).toBe(true);
    expect(isArchivedOrganizationStatus("Archivée")).toBe(true);
    expect(isArchivedOrganizationStatus("ACTIVE")).toBe(false);
    expect(isArchivedOrganizationStatus(null)).toBe(false);
  });
});

import { isAdminLabContentLabel, withoutAdminLabContent } from "./selectable-organizations";

describe("contenus de recette", () => {
  it("reconnaît services, questionnaires et avantages de recette", () => {
    expect(isAdminLabContentLabel("Service de recette locale", "E2E_LOCAL_20240D8A9A8444F5_SERVICE")).toBe(true);
    expect(isAdminLabContentLabel("Lot2 service", "LOT2_SVC_04E70DC4A915")).toBe(true);
    expect(isAdminLabContentLabel("Diagnostic de recette")).toBe(true);
    expect(isAdminLabContentLabel("Consultation synthétique E2E_BENEFIT_67D30EBD50D34097")).toBe(true);
    expect(isAdminLabContentLabel("Préparation à l’audit financier", "ACC-AUDIT-PREP")).toBe(false);
  });
  it("conserve tout sur demande explicite", () => {
    const rows = ["Diagnostic de recette", "Tenue comptable"];
    expect(withoutAdminLabContent(rows, (r) => [r])).toEqual(["Tenue comptable"]);
    expect(withoutAdminLabContent(rows, (r) => [r], true)).toEqual(rows);
  });
});
