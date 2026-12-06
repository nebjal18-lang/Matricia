import { describe, expect, it } from "vitest";
import type { PreparationOverview } from "@/modules/admin/screens/delivery-preparation/model";
import { adminGlobalState, adminGlobalStateCopy, buildLaunchReadiness, buildNetworkReadiness, withNetworkReadiness } from "./home-state";

const complete: PreparationOverview = {
  services_pending: 0,
  services_drafted: 10,
  categories_pending: 0,
  categories_drafted: 5,
  legal_drafted: 11,
  legal_total: 11,
  box_drafted: 3,
  integrations_drafted: 5,
  integrations_secret: 5,
  integrations_total: 5,
  release_drafted: 4,
  release_total: 4,
};

describe("adminGlobalState (§18)", () => {
  it("priorise exception, puis dépassement, puis action", () => {
    expect(adminGlobalState({ ordered: [], overdue: 0, exceptions: 0 })).toBe("NORMAL");
    expect(adminGlobalState({ ordered: [{} as never], overdue: 0, exceptions: 0 })).toBe("ACTION_REQUIRED");
    expect(adminGlobalState({ ordered: [{} as never], overdue: 1, exceptions: 0 })).toBe("SLA_BREACH");
    expect(adminGlobalState({ ordered: [{} as never], overdue: 1, exceptions: 1 })).toBe("EXCEPTION");
  });

  it("donne un libellé métier FR et AR", () => {
    expect(adminGlobalStateCopy("SLA_BREACH", "fr").label).toBe("Délais dépassés");
    expect(adminGlobalStateCopy("NORMAL", "ar").tone).toBe("ok");
  });
});

describe("buildNetworkReadiness", () => {
  const isFixture = (name: string) => name.startsWith("TEST");
  it("compte franchises actives, inscriptions et acteurs vérifiés, hors test et archivés", () => {
    const items = buildNetworkReadiness([
      { display_name: "Franchise Casa", status: "ACTIVE", role_codes: ["FRANCHISE"] },
      { display_name: "Client A", status: "ACTIVE", role_codes: ["CLIENT"], client_compliance_status: "VERIFIED" },
      { display_name: "Atlas", status: "ACTIVE", role_codes: ["PROVIDER"], provider_identity_verified: true },
      { display_name: "TEST client", status: "ACTIVE", role_codes: ["CLIENT"], client_compliance_status: "VERIFIED" },
      { display_name: "Ancien", status: "ARCHIVED", role_codes: ["PROVIDER"], provider_identity_verified: true },
    ], "fr", "", isFixture);
    expect(items.map((item) => [item.id, item.done])).toEqual([["franchise", true], ["signups", true], ["actors", true]]);
    expect(items[1]?.detail).toBe("1 client(s), 1 sous-traitant(s).");
  });

  it("signale ce qui manque et oriente vers la conformité en premier", () => {
    const items = buildNetworkReadiness([
      { display_name: "Client A", status: "ACTIVE", role_codes: ["CLIENT"], client_compliance_status: "PENDING" },
      { display_name: "Franchise", status: "PENDING", role_codes: ["FRANCHISE"] },
    ], "fr", "?organizationId=x", isFixture);
    expect(items.every((item) => !item.done)).toBe(true);
    expect(items[2]?.href).toBe("/fr/administration/conformite-clients?organizationId=x");
  });

  it("fusionne avec la checklist de préparation", () => {
    const merged = withNetworkReadiness(buildLaunchReadiness(complete, "fr", ""), [{ id: "x", label: "x", detail: "", done: false, href: "/" }]);
    expect(merged.total).toBe(6);
    expect(merged.ready).toBe(false);
  });
});

describe("buildLaunchReadiness", () => {
  it("est prêt quand tous les réglages sont faits", () => {
    const readiness = buildLaunchReadiness(complete, "fr", "");
    expect(readiness.ready).toBe(true);
    expect(readiness.done).toBe(readiness.total);
  });

  it("liste ce qui manque avec un lien vers la bonne section", () => {
    const readiness = buildLaunchReadiness({ ...complete, services_pending: 2, categories_pending: 1, legal_drafted: 7, box_drafted: 0 }, "fr", "?organizationId=x");
    expect(readiness.ready).toBe(false);
    expect(readiness.done).toBe(2);
    const missing = readiness.items.filter((item) => !item.done);
    expect(missing.map((item) => item.id)).toEqual(["catalog-ar", "legal", "box"]);
    expect(missing[0]?.detail).toBe("3 nom(s) arabe(s) à reprendre.");
    expect(missing[1]?.href).toBe("/fr/administration/preparation?organizationId=x#legal");
  });
});
