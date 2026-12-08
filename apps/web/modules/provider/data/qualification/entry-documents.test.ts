import { describe, expect, it } from "vitest";
import { entryDocumentChecklist } from "./entry-documents";

const today = "2026-12-08";

describe("entry document checklist", () => {
  it("lists the three required kinds, missing ones included", () => {
    expect(entryDocumentChecklist([], today).map((item) => [item.kind, item.state])).toEqual([["LEGAL", "missing"], ["FISCAL", "missing"], ["INSURANCE", "missing"]]);
  });

  it("states valid, pending, expiring and expired documents", () => {
    const items = entryDocumentChecklist([
      { id: "a", kind: "LEGAL", status: "VERIFIED", expiresOn: null },
      { id: "b", kind: "FISCAL", status: "SUBMITTED", expiresOn: "2027-06-01" },
      { id: "c", kind: "INSURANCE", status: "VERIFIED", expiresOn: "2026-12-20" },
    ], today);
    expect(items.map((item) => item.state)).toEqual(["valid", "pending", "expiring"]);
    expect(entryDocumentChecklist([{ id: "d", kind: "INSURANCE", status: "VERIFIED", expiresOn: "2026-12-08" }], today)[2]?.state).toBe("expired");
  });

  it("gives the reviewer's reason for a rejected document", () => {
    const [legal] = entryDocumentChecklist([{ id: "a", kind: "LEGAL", status: "REJECTED", expiresOn: null, rejectionReason: "  Extrait RC de plus de 3 mois  " }], today);
    expect(legal).toMatchObject({ state: "rejected", rejectionReason: "Extrait RC de plus de 3 mois" });
  });
});
