import { describe, expect, it } from "vitest";
import { buildContractCard, type ContractCardInput } from "./contract-card";

const contract: ContractCardInput = {
  id: "c-1",
  status: "ACTIVE",
  currentVersion: 2,
  versions: [
    { version: 1, price_minor: "100000", currency: "MAD", request_snapshot: { title: "Ancien objet" }, parties: [] },
    {
      version: 2,
      price_minor: "125025",
      currency: "MAD",
      request_snapshot: { title: "Audit énergétique du siège", description: "Détail" },
      parties: [
        { party_role: "PROVIDER", legal_snapshot: { display_name: "Prestataire" } },
        { party_role: "CLIENT", legal_snapshot: { legal_name: "Atlas SARL", display_name: "Atlas" } },
      ],
    },
  ],
};

describe("buildContractCard", () => {
  it("summarizes the current version in business terms", () => {
    const card = buildContractCard(contract, [
      { id: "m-1", contractId: "c-1", status: "IN_PROGRESS", milestones: [
        { title: "Rapport final", status: "PENDING", dueAt: "2026-12-20T10:00:00Z" },
        { title: "Visite", status: "PENDING", dueAt: "2026-12-10T10:00:00Z" },
        { title: "Cadrage", status: "DONE", dueAt: "2026-12-01T10:00:00Z" },
      ] },
    ]);
    expect(card).toEqual({ id: "c-1", client: "Atlas", subject: "Audit énergétique du siège", priceMinor: "125025", currency: "MAD", status: "ACTIVE", nextDueAt: "2026-12-10T10:00:00Z", nextDueLabel: "Visite", missionId: "m-1" });
  });

  it("returns null fields instead of inventing values", () => {
    const card = buildContractCard({ ...contract, versions: [{ version: 2, price_minor: "0", currency: "MAD", request_snapshot: null, parties: [] }] }, []);
    expect(card.client).toBeNull();
    expect(card.subject).toBeNull();
    const named = { ...contract, versions: [{ version: 2, price_minor: "0", currency: "MAD", request_snapshot: null, parties: [], items: [{ item_type: "DELIVERABLE", label_fr: "Film", label_ar: "فيلم" }] }] };
    expect(buildContractCard(named, []).subject).toBe("Film");
    expect(buildContractCard(named, [], "ar").subject).toBe("فيلم");
    expect(card.nextDueAt).toBeNull();
    expect(card.missionId).toBeNull();
  });
});
