import { describe, expect, it } from "vitest";
import { sectionSettingsSchemas } from "./model";
import { buildPublicContact } from "@/modules/public/data/contact/public-contact";
import { resolveLegalPublication } from "@/modules/public/data/legal/publication";
import { buildMatriciaTransferDetails, formatIban, formatRib, isMoroccanRib, isValidMoroccanIban, normalizeIban, normalizeRib } from "./bank-details";

// Valeurs fictives : code banque 999999, jamais attribué.
const rib = "999999000000000012345601";
const iban = "MA15999999000000000012345601";
const company = { legalName: "Matricia Recette SARL", displayName: "Matricia", ice: "", websiteUrl: "", rc: "RC-1", ifNumber: "IF-1", address: "1 rue de la Recette", city: "Casablanca", country: "MA", currency: "MAD", supportEmail: "contact@example.invalid", supportPhone: "+212600000000", defaultLocale: "fr", timezone: "Africa/Casablanca" };

describe("coordonnées bancaires de Matricia", () => {
  it("normalise les espaces, points et tirets d'un RIB et d'un IBAN", () => {
    expect(normalizeRib("999 999 0000000000123456 01")).toBe(rib);
    expect(normalizeRib("999999-0000000000123456.01")).toBe(rib);
    expect(normalizeIban("ma15 9999 9900 0000 0000 1234 5601")).toBe(iban);
  });

  it("exige 24 chiffres pour le RIB", () => {
    expect(isMoroccanRib(rib)).toBe(true);
    expect(isMoroccanRib(rib.slice(1))).toBe(false);
    expect(isMoroccanRib(`${rib}0`)).toBe(false);
    expect(isMoroccanRib("99999900000000001234560A")).toBe(false);
  });

  it("contrôle la somme de l'IBAN marocain", () => {
    expect(isValidMoroccanIban(iban)).toBe(true);
    expect(isValidMoroccanIban("MA15999999000000000012345602")).toBe(false);
    expect(isValidMoroccanIban("FR15999999000000000012345601")).toBe(false);
    expect(isValidMoroccanIban(iban.slice(1))).toBe(false);
  });

  it("formate pour la lecture", () => {
    expect(formatRib(rib)).toBe("999 999 0000000000123456 01");
    expect(formatIban(iban)).toBe("MA15 9999 9900 0000 0000 1234 5601");
  });

  it("n'affiche rien tant que RIB, titulaire et banque ne sont pas tous valides", () => {
    expect(buildMatriciaTransferDetails(null)).toBeNull();
    expect(buildMatriciaTransferDetails({})).toBeNull();
    expect(buildMatriciaTransferDetails({ bankRib: rib, bankName: "Banque", bankAccountHolder: "" })).toBeNull();
    expect(buildMatriciaTransferDetails({ bankRib: rib.slice(1), bankName: "Banque", bankAccountHolder: "Matricia" })).toBeNull();
    expect(buildMatriciaTransferDetails({ bankRib: rib, bankName: "Banque Recette", bankAccountHolder: "Matricia Recette SARL" })).toEqual({ holder: "Matricia Recette SARL", bankName: "Banque Recette", rib, iban: null });
  });

  it("n'expose l'IBAN que s'il est valide et cohérent avec le RIB", () => {
    const base = { bankRib: rib, bankName: "Banque Recette", bankAccountHolder: "Matricia Recette SARL" };
    expect(buildMatriciaTransferDetails({ ...base, bankIban: iban })?.iban).toBe(iban);
    expect(buildMatriciaTransferDetails({ ...base, bankIban: "MA15999999000000000012345602" })?.iban).toBeNull();
  });
});

describe("configuration d'entreprise avec coordonnées bancaires", () => {
  const parse = (extra: Record<string, string>) => sectionSettingsSchemas.COMPANY.safeParse({ ...company, ...extra });

  it("reste valide sans coordonnées bancaires", () => {
    expect(parse({}).success).toBe(true);
    expect(parse({ bankName: "", bankAccountHolder: "", bankRib: "", bankIban: "" }).success).toBe(true);
  });

  it("enregistre un RIB normalisé en chiffres seuls", () => {
    const result = parse({ bankName: "Banque Recette", bankAccountHolder: "Matricia Recette SARL", bankRib: "999 999 0000000000123456 01", bankIban: "ma15 9999 9900 0000 0000 1234 5601" });
    expect(result.success && result.data).toMatchObject({ bankRib: rib, bankIban: iban });
  });

  it("refuse un RIB incomplet, un IBAN faux ou incohérent, et une banque sans titulaire", () => {
    expect(parse({ bankName: "Banque", bankAccountHolder: "Matricia", bankRib: rib.slice(1) }).success).toBe(false);
    expect(parse({ bankName: "Banque", bankAccountHolder: "Matricia", bankRib: rib, bankIban: "MA15999999000000000012345602" }).success).toBe(false);
    expect(parse({ bankName: "Banque", bankAccountHolder: "Matricia", bankRib: "999999000000000012345699", bankIban: iban }).success).toBe(false);
    expect(parse({ bankName: "Banque", bankRib: rib }).success).toBe(false);
    expect(parse({ bankRib: rib }).success).toBe(false);
    expect(parse({ bankIban: iban }).success).toBe(false);
  });
});

describe("les coordonnées bancaires restent hors des pages publiques", () => {
  const settings = { ...company, bankName: "Banque Recette", bankAccountHolder: "Matricia Recette SARL", bankRib: rib, bankIban: iban };

  it("ne figurent ni dans le contact public ni dans les mentions légales", () => {
    const publicOutput = JSON.stringify({ contact: buildPublicContact(settings), legal: resolveLegalPublication({ company: { revisionId: "00000000-0000-4000-8000-000000000001", settings }, env: {} }) });
    expect(publicOutput).not.toContain(rib);
    expect(publicOutput).not.toContain(iban);
    expect(publicOutput).not.toContain("Banque Recette");
  });
});
