import { describe, expect, it } from "vitest";
import { legalPublication, legalPublicationFields, legalPublicationSample, resolveLegalPublication } from "./publication";
describe("legal publication", () => {
  it("never manufactures the contracting entity from deployment variables", () => { const config = legalPublication({}); expect(config.ready).toBe(false); expect(config.missing).toContain("LEGAL_ENTITY_NAME"); expect(config.values.LEGAL_ENTITY_NAME).toBeNull(); });
  it("requires both translations and an approval reference", () => { const env = Object.fromEntries(legalPublicationFields.map(key => [key,"approved"])); expect(legalPublication(env).ready).toBe(true); delete env.LEGAL_RETENTION_AR; expect(legalPublication(env).missing).toEqual(["LEGAL_RETENTION_AR"]); });
  it("shows the clearly fictitious sample, never ready, until real data is supplied", () => {
    const result = resolveLegalPublication({ env: {} });
    expect(result).toMatchObject({ ref: "SAMPLE", sample: true, ready: false, missing: [] });
    expect(result.values.LEGAL_ENTITY_NAME).toContain("fictive");
    expect(result.values.LEGAL_PRIVACY_EMAIL).toMatch(/\.invalid$/u);
  });
  it("prefers the approved company profile over variables, field by field", () => {
    const env = Object.fromEntries(legalPublicationFields.map(key => [key, `env ${key}`]));
    const result = resolveLegalPublication({ env, company: { revisionId: "fb421000-0000-4000-8000-000000000001", settings: { legalName: "Éditeur approuvé", address: "1 rue A", city: "Rabat", rc: "123", ice: "001234567000089", supportEmail: "contact@example.invalid", hostName: "" } } });
    expect(result.ref).toBe("fb421000-0000-4000-8000-000000000001");
    expect(result.values.LEGAL_ENTITY_NAME).toBe("Éditeur approuvé");
    expect(result.values.LEGAL_ENTITY_ADDRESS).toBe("1 rue A, Rabat");
    expect(result.values.LEGAL_REGISTRATION_ID).toBe("RC 123 · ICE 001234567000089");
    expect(result.values.LEGAL_PRIVACY_EMAIL).toBe("contact@example.invalid");
    expect(result.values.LEGAL_HOST_NAME).toBe("env LEGAL_HOST_NAME");
    expect(result.ready).toBe(true);
  });
  it("fills only absent fields from the sample and flags the publication", () => {
    const result = resolveLegalPublication({ env: { LEGAL_ENTITY_NAME: "Éditeur réel" } });
    expect(result).toMatchObject({ ref: "ENV", sample: true, ready: false });
    expect(result.values.LEGAL_ENTITY_NAME).toBe("Éditeur réel");
    expect(result.values.LEGAL_HOST_NAME).toBe(legalPublicationSample.LEGAL_HOST_NAME);
  });
});
