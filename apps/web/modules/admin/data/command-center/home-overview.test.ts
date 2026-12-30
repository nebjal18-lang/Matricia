import { describe, expect, it } from "vitest";
import { ADMIN_WORK_PAGE_SIZE, adminHomeWork, countLabel } from "./home-overview";
import type { AdminWorkItem } from "./model";
import { workItemOrganizationLabel } from "./view-model";

const NOW = "2026-12-29T12:00:00.000Z";
const item = (id: string, over: Partial<AdminWorkItem> = {}): AdminWorkItem => ({
  id, queueKey: "EXCEPTIONS", queueLabelFr: "Exceptions", queueLabelAr: "استثناءات", organizationId: null, sourceKind: "EXCEPTION",
  resourceType: "case", resourceId: id, titleFr: `Dossier ${id}`, titleAr: `ملف ${id}`, priority: "HIGH", status: "OPEN",
  dueAt: "2027-01-05T12:00:00.000Z", assignedTo: null, rowVersion: 1, ...over,
});

describe("adminHomeWork", () => {
  it("shows one case of each kind before a second case of the same kind", () => {
    const late = { dueAt: "2026-12-20T12:00:00.000Z" };
    const work = adminHomeWork([
      item("a", late), item("b", late), item("c", late),
      item("d", { sourceKind: "DISPUTE", priority: "CRITICAL" }), item("e", { sourceKind: "DOCUMENT" }),
    ], 5, NOW);
    expect(work.priorities.map((entry) => entry.id)).toEqual(["a", "d", "e", "b"]);
    expect(work.first?.id).toBe("a");
    expect(work.summary.overdue).toBe(3);
    expect(work.truncated).toBe(false);
  });

  it("has nothing to open when no case is waiting", () => {
    const work = adminHomeWork([], 0, NOW);
    expect(work.first).toBeNull();
    expect(work.priorities).toEqual([]);
  });

  it("shows a count read from a full page as a minimum", () => {
    expect(adminHomeWork([item("a")], ADMIN_WORK_PAGE_SIZE, NOW).truncated).toBe(true);
    expect(countLabel(92, true)).toBe("92+");
    expect(countLabel(0, true)).toBe("0");
    expect(countLabel(12, false)).toBe("12");
  });
});

describe("workItemOrganizationLabel", () => {
  it("does not take the end of a hyphenated word for a company", () => {
    expect(workItemOrganizationLabel(item("a", { titleFr: "Facture sous-traitant à rapprocher" }), "fr")).toBe("Organisation à préciser");
    expect(workItemOrganizationLabel(item("a", { titleFr: "Document à revoir — Atelier Souss" }), "fr")).toBe("Atelier Souss");
  });
});
