import { describe, expect, it } from "vitest";
import { auditActionLabel, auditActorLabel, auditEventRowSchema, auditPageHref, auditResourceLabel, parseAuditQuery } from "./model";

describe("parseAuditQuery", () => {
  it("borne la page et rejette les filtres non sûrs", () => {
    expect(parseAuditQuery({})).toEqual({ page: 1, action: "", resource: "" });
    expect(parseAuditQuery({ page: "-4", action: "client.compliance", resource: "organization" })).toEqual({ page: 1, action: "client.compliance", resource: "organization" });
    expect(parseAuditQuery({ page: "999999", action: "x%' or 1=1", resource: "a b" })).toEqual({ page: 10_000, action: "", resource: "" });
  });
});

describe("libellés lisibles", () => {
  it("rend actions, ressources et auteurs lisibles", () => {
    expect(auditActionLabel("client.compliance.DECIDED", "fr")).toBe("Client · conformité · décidé");
    expect(auditActionLabel("quote.comparison.created", "ar")).toBe("عرض السعر · المقارنة · تم الإنشاء");
    expect(auditResourceLabel("provider_invoice", "fr")).toBe("Sous-traitant · facture");
    // Un mot pas encore traduit reste écrit au lieu de disparaître.
    expect(auditActionLabel("client.zzz.created", "fr")).toBe("Client · zzz · créé");
    expect(auditActorLabel("SYSTEM", "fr")).toBe("Système");
    expect(auditActorLabel("USER", "ar")).toBe("مستخدم");
  });
});

describe("auditPageHref", () => {
  it("conserve les filtres et omet la page 1", () => {
    const query = { page: 2, action: "merge", resource: "" };
    expect(auditPageHref("fr", query, 1)).toBe("/fr/administration/audit?action=merge");
    expect(auditPageHref("ar", query, 3)).toBe("/ar/administration/audit?action=merge&page=3");
  });
});

describe("auditEventRowSchema", () => {
  it("accepte un identifiant numérique et refuse un acteur inconnu", () => {
    const row = { id: 12, organization_id: null, actor_type: "USER", action: "a.b.c", resource_type: "org", resource_id: null, occurred_at: "2026-12-05T10:00:00Z" };
    expect(auditEventRowSchema.parse(row).id).toBe("12");
    expect(auditEventRowSchema.safeParse({ ...row, actor_type: "ROBOT" }).success).toBe(false);
  });
});
