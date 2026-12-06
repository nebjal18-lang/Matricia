import { describe, expect, it } from "vitest";
import type { AdminWorkItem } from "./model";
import { availableRoleViews, defaultRoleView, filterByRoleView, resolveRoleView, roleViewLabel } from "./role-views";

const item = (sourceKind: string) => ({ id: sourceKind, sourceKind }) as AdminWorkItem;
const items = ["FINANCE", "APPROVAL", "POOL", "DOCUMENT", "RISK_FLAG", "EXCEPTION", "DISPUTE", "SLA_BREACH", "CATALOG", "MANUAL_REVIEW"].map(item);

describe("role-views", () => {
  it("ouvre la vue métier d’un rôle spécialisé et tout pour un admin", () => {
    expect(defaultRoleView(new Set(["FINANCE_MANAGER"]))).toBe("finance");
    expect(defaultRoleView(new Set(["LIBRARY_MANAGER"]))).toBe("catalogue");
    expect(defaultRoleView(new Set(["FINANCE_MANAGER", "COMPLIANCE_MANAGER"]))).toBe("tout");
    expect(defaultRoleView(new Set(["MATRICIA_ADMIN", "FINANCE_MANAGER"]))).toBe("tout");
    expect(defaultRoleView(new Set())).toBe("tout");
  });

  it("propose toutes les vues aux rôles globaux, sinon seulement les siennes", () => {
    expect(availableRoleViews(new Set(["SUPER_ADMIN"]))).toHaveLength(6);
    expect(availableRoleViews(new Set(["READ_ONLY_AUDITOR"]))).toHaveLength(6);
    expect(availableRoleViews(new Set(["DISPUTE_MANAGER"]))).toEqual(["tout", "litiges"]);
  });

  it("refuse une vue non autorisée et retombe sur la vue par défaut", () => {
    expect(resolveRoleView("finance", new Set(["DISPUTE_MANAGER"]))).toBe("litiges");
    expect(resolveRoleView("tout", new Set(["DISPUTE_MANAGER"]))).toBe("tout");
    expect(resolveRoleView("inconnue", new Set(["SUPER_ADMIN"]))).toBe("tout");
  });

  it("filtre les dossiers par métier", () => {
    expect(filterByRoleView(items, "tout")).toHaveLength(items.length);
    expect(filterByRoleView(items, "finance").map((row) => row.id)).toEqual(["FINANCE", "APPROVAL", "POOL"]);
    expect(filterByRoleView(items, "litiges").map((row) => row.id)).toEqual(["DISPUTE", "SLA_BREACH"]);
    expect(filterByRoleView(items, "catalogue").map((row) => row.id)).toEqual(["APPROVAL", "CATALOG"]);
  });

  it("libelle les vues en FR et AR", () => {
    expect(roleViewLabel("conformite", "fr")).toBe("Conformité");
    expect(roleViewLabel("tout", "ar")).toBe("كل الملفات");
  });
});
