import { describe, expect, it } from "vitest";
import { toContractCard } from "./card-model";

const contract = {
  id: "c1", providerOrganizationId: "p1", providerOrganizationName: "Atlas Conseil", title: null, status: "ACTIVE",
  currentVersion: 1, rowVersion: 1, versionId: "v1", selectedQuoteVersionId: "q1", priceMinor: "100000", currency: "MAD",
  contentHash: "h", changeReason: "Fixture E2E P25", createdAt: "2026-01-01T00:00:00Z", signatureCount: 2, signatures: [], history: [],
  items: [] as Array<{ id: string; key: string; type: "DELIVERABLE" | "EXCLUSION"; label: string; sortOrder: number }>,
};

describe("toContractCard", () => {
  it("names the contract after the provider when no object exists, never with an identifier", () => {
    const card = toContractCard(contract as never, undefined, "fr");
    expect(card.title).toBe("Contrat avec Atlas Conseil");
    expect(card.title).not.toContain("c1");
    expect(card.nextDue).toBeNull();
  });

  it("prefers the mission title, then the first deliverable", () => {
    const withItem = { ...contract, items: [{ id: "i", key: "K", type: "DELIVERABLE" as const, label: "Charte graphique", sortOrder: 1 }] };
    expect(toContractCard(withItem as never, undefined, "ar").title).toBe("Charte graphique");
    expect(toContractCard(withItem as never, { title: "Lancement de marque", milestones: [] } as never, "fr").title).toBe("Lancement de marque");
  });

  it("keeps the earliest open, non-retired milestone as next due", () => {
    const mission = { title: null, milestones: [
      { id: "a", title: "Livré", status: "APPROVED", dueAt: "2026-01-01T00:00:00Z", rowVersion: 1, key: "A" },
      { id: "b", title: "Retiré", status: "PENDING", dueAt: "2026-01-02T00:00:00Z", rowVersion: 1, key: "B", retired: true },
      { id: "c", title: "Maquettes", status: "IN_PROGRESS", dueAt: "2026-02-01T00:00:00Z", rowVersion: 1, key: "C" },
      { id: "d", title: "Recette", status: "PENDING", dueAt: "2026-03-01T00:00:00Z", rowVersion: 1, key: "D" },
    ] };
    expect(toContractCard(contract as never, mission as never, "fr").nextDue).toEqual({ title: "Maquettes", dueAt: "2026-02-01T00:00:00Z" });
  });

  it("states the next step from the status", () => {
    expect(toContractCard({ ...contract, status: "PENDING_SIGNATURE", signatureCount: 1 } as never, undefined, "fr").nextStep).toBe("Prochaine étape : signer (1/2 signatures).");
    expect(toContractCard({ ...contract, status: "DRAFT" } as never, undefined, "ar").nextStep).toContain("المصادقة");
    expect(toContractCard(contract as never, { title: null, milestones: [] } as never, "fr").nextStep).toBe("Prochaine étape : suivre la mission.");
  });

  it("falls back to a neutral label without provider", () => {
    expect(toContractCard({ ...contract, providerOrganizationName: null } as never, undefined, "ar").title).toBe("عقد خدمة");
  });
});
