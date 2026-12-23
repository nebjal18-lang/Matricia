import { describe, expect, it, vi } from "vitest";

vi.mock("@/modules/shared/lib/platform-configuration/repository", () => ({ loadActiveCompanyProfile: vi.fn() }));

import { loadMatriciaTransferDetails } from "./transfer-details";

// Valeurs fictives : code banque 999999, jamais attribué.
const settings = { bankName: "Banque Recette", bankAccountHolder: "Matricia Recette SARL", bankRib: "999999000000000012345601", bankIban: "MA15999999000000000012345601", supportEmail: "contact@example.invalid" };

describe("coordonnées de virement de Matricia pour les prestataires", () => {
  it("lit RIB, IBAN, titulaire et banque dans la configuration approuvée, rien d'autre", async () => {
    const details = await loadMatriciaTransferDetails(async () => settings);
    expect(details).toEqual({ holder: "Matricia Recette SARL", bankName: "Banque Recette", rib: "999999000000000012345601", iban: "MA15999999000000000012345601" });
    expect(Object.keys(details ?? {}).sort()).toEqual(["bankName", "holder", "iban", "rib"]);
  });

  it("renvoie null sans configuration ou sans coordonnées bancaires", async () => {
    expect(await loadMatriciaTransferDetails(async () => null)).toBeNull();
    expect(await loadMatriciaTransferDetails(async () => ({ supportEmail: "contact@example.invalid" }))).toBeNull();
  });

  it("renvoie null quand la configuration est illisible, sans lever d'erreur dans la page", async () => {
    expect(await loadMatriciaTransferDetails(async () => { throw new Error("CONFIGURATION_UNAVAILABLE"); })).toBeNull();
  });
});
