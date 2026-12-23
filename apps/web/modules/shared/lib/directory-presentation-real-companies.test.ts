import { describe, expect, it } from "vitest";
import { isDirectoryFixture, isDirectoryOrgFixture, organizationDisplayLabel } from "./directory-presentation";

// Mêmes listes que supabase/tests/0451 : l'écran et la base appliquent une seule règle.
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
const testOrganizations = [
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
    expect(isDirectoryOrgFixture(name)).toBe(false);
    expect(isDirectoryFixture({ email: "contact@societe.ma", displayName: name, organizationName: name })).toBe(false);
    expect(organizationDisplayLabel(name, "fr")).toBe(name);
  });
  it.each(testOrganizations)("écarte le jeu de recette « %s »", (name) => {
    expect(isDirectoryOrgFixture(name)).toBe(true);
  });
});
