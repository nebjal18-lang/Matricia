import { describe, expect, it } from "vitest";
import { isDirectoryFixture, organizationDisplayLabel } from "./directory-presentation";
import { isTestAccount } from "./test-accounts";

// Aucun nom ne masque une organisation : seule la case « compte de test » le fait (supabase/tests/0451).
const realCompanies = [
  "Demo Conseil SARL",
  "Société Démo Atlas",
  "Client Test Maroc",
  "P12 Logistique",
  "Lot 4 Construction",
  "Test & Mesure SARL",
  "Textile Synthétique SARL",
  "E2E Logistics",
  "Atlas Testing Lab",
  "Cabinet Benali",
  "Matricia Baseline Development",
  "Laboratoire de Validation Rabat",
  "Film Demo Studio",
  "GM Motors Maroc"
];
const namesThatLookLikeTests = [
  "P05 E2E A a2290000-0000-4000-8000-000000000003",
  "Lot2 Provider FB52D68073C2",
  "P05 rôles P24-P26 694d4e9dc9e740eaaaafe02665aaf082",
  "P23 Provider cible",
  "Service de recette locale",
  "P05",
  "P05 A",
  "Client test A",
  "TEST local franchise CRM",
  "GM25 local 0508366b-86b8-4a47-8120-d5980d029a75",
  "Franchisé · Démo Matricia",
  "Candidat Démo Matricia",
  "Demo provider A film COM",
  "Demo client COM film",
  "Comparatif Démo IT",
  "Prestataire - Bibliothèque concurrence"
];

describe("organisations masquées des files d'administration", () => {
  it.each(realCompanies)("garde visible l'entreprise « %s » et son nom", (name) => {
    expect(isDirectoryFixture({ email: "contact@societe.ma", displayName: name, organizationName: name })).toBe(false);
    expect(organizationDisplayLabel(name, "fr")).toBe(name);
  });
  it.each(namesThatLookLikeTests)("ne masque pas « %s » sur son seul nom", (name) => {
    expect(isDirectoryFixture({ email: "contact@societe.ma", organizationName: name })).toBe(false);
    expect(isTestAccount({ ids: [], names: [] }, { names: [name] })).toBe(false);
  });
  it("un identifiant connu décide seul, même si le nom est celui d'un compte de test", () => {
    const accounts = { ids: ["marked"], names: ["Atlas Recette"] };
    expect(isTestAccount(accounts, { id: "other", names: ["Atlas Recette"] })).toBe(false);
    expect(isTestAccount(accounts, { id: "marked" })).toBe(true);
    expect(isTestAccount(accounts, { names: ["Atlas Recette "] })).toBe(true);
  });
});
