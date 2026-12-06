import { describe, expect, it } from "vitest";
import { franchiseMandateCapabilities } from "./mandate-capabilities";

describe("franchiseMandateCapabilities", () => {
  it("never leaves an active mandate without rights", () => {
    for (const locale of ["fr", "ar"] as const) {
      const rights = franchiseMandateCapabilities({ locale, status: "ACTIVE", mandateCode: "FRANCHISEE", canWrite: false });
      expect(rights.canDo.length).toBeGreaterThan(0);
      expect(rights.needsValidation.length).toBeGreaterThan(0);
    }
  });

  it("adds invitations only when the account may write", () => {
    const reader = franchiseMandateCapabilities({ locale: "fr", status: "ACTIVE", mandateCode: null, canWrite: false });
    const writer = franchiseMandateCapabilities({ locale: "fr", status: "ACTIVE", mandateCode: null, canWrite: true });
    expect(writer.canDo).toHaveLength(reader.canDo.length + 1);
    expect(writer.canDo.at(-1)).toMatch(/Inviter/);
  });

  it("replaces technical mandate codes with a readable label", () => {
    expect(franchiseMandateCapabilities({ locale: "fr", status: "ACTIVE", mandateCode: "FRANCHISEE", canWrite: false }).mandateLabel).toBe("Franchise standard");
    expect(franchiseMandateCapabilities({ locale: "ar", status: "ACTIVE", mandateCode: "it", canWrite: false }).mandateLabel).toBe("امتياز تقنية المعلومات");
    expect(franchiseMandateCapabilities({ locale: "fr", status: "ACTIVE", mandateCode: "X_UNKNOWN", canWrite: false }).mandateLabel).toBe("Mandat de franchise");
  });

  it("explains what is blocked when the mandate is not active", () => {
    const rights = franchiseMandateCapabilities({ locale: "fr", status: "SUSPENDED", mandateCode: "FRANCHISEE", canWrite: true });
    expect(rights.canDo).toEqual([]);
    expect(rights.needsValidation).toEqual(["Réactivation du mandat par Matricia"]);
  });
});
