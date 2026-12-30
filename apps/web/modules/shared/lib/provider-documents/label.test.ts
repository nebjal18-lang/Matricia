import { describe, expect, it } from "vitest";
import { providerDocumentLabel } from "./label";

describe("providerDocumentLabel", () => {
  it("names the known codes in both languages", () => {
    expect(providerDocumentLabel("IDENTITY_LEGAL", "fr")).toBe("Registre de commerce");
    expect(providerDocumentLabel("DEMO_ATTESTATION_FISCALE", "ar")).toBe("شهادة الوضعية الجبائية");
  });

  it("falls back on the document kind, then on readable words", () => {
    expect(providerDocumentLabel("LOT_3_INSURANCE", "fr")).toBe("Attestation d’assurance");
    expect(providerDocumentLabel("ISO_9001_QUALITE", "fr")).toBe("ISO 9001 qualite");
  });

  it("leaves a name typed by a person untouched", () => {
    expect(providerDocumentLabel("Attestation CNSS 2026", "fr")).toBe("Attestation CNSS 2026");
  });
});
