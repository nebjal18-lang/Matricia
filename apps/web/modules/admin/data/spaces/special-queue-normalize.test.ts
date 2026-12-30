import { describe, expect, it } from "vitest";
import { normalizeSpecialQueueRow } from "./special-queue-normalize";

const id = "11111111-1111-4111-8111-111111111111";

describe("normalizeSpecialQueueRow", () => {
  it("drops capacite trailing status so expiration stays a plain date", () => {
    const row = normalizeSpecialQueueRow("fr", "capacite", "", {
      id,
      href: "",
      title: "Doc",
      status: "ACTIVE",
      tone: "mint",
      cells: ["Org", "RC", "ACTIVE", "—", "—", "ID v1", "2029-11-08", "ACTIVE"],
    });
    expect(row.cells).toHaveLength(7);
    expect(row.cells[6]).toBe("2029-11-08");
  });

  it("shows words instead of codes for documents and qualification decisions", () => {
    const base = { id, href: "", title: "Atelier", tone: "sky" as const };
    const document = normalizeSpecialQueueRow("fr", "capacite", "", { ...base, status: "VERIFIED", cells: ["Atelier", "RC_PRO", "VERIFIED", "—", "—", "INSURANCE v2", "—"] });
    expect(document.cells[5]).toBe("Assurance v2");
    for (const locale of ["fr", "ar"] as const) {
      const row = normalizeSpecialQueueRow(locale, "qualification", "", { ...base, status: "NOT_REQUESTED", cells: ["Atelier", "COM-PHOTO", "—", "non éligible", "NOT_REQUESTED", "QUALIFICATION_NOT_DECIDED"] });
      expect(row.cells.slice(4).join(" ")).not.toMatch(/[A-Z]+_[A-Z]+/);
      expect(row.cells[1]).toBe("COM-PHOTO");
    }
  });

  it("repairs gouvernance so Risque is empty and État keeps status", () => {
    const row = normalizeSpecialQueueRow("fr", "gouvernance", "", {
      id,
      href: "",
      title: "INITIAL_ACTIVATION",
      status: "PENDING",
      tone: "sky",
      cells: ["abcd1234", "Lib", "INITIAL_ACTIVATION", "E2E_SOUSS_ZONE", "1", "PENDING", "PENDING", "—"],
    });
    expect(row.cells[5]).toBe("—");
    expect(row.cells[6]).toBe("PENDING");
    expect(row.cells[3]).toBe("Souss Zone");
  });

  it("moves litiges status out of Contradictoire", () => {
    const row = normalizeSpecialQueueRow("fr", "litiges", "", {
      id,
      href: "",
      title: "DELIVERY_LATE",
      status: "OPEN",
      tone: "peach",
      cells: ["abcd1234", "mission1", "DELIVERY_LATE", "DELIVERY_LATE", "2", "OPEN", "—", "—", "OPEN"],
    });
    expect(row.cells[5]).toBe("—");
    expect(row.cells[8]).toBe("OPEN");
  });

  it("translates providers SQL status codes and keeps service codes", () => {
    const row = normalizeSpecialQueueRow("ar", "providers", "", {
      id,
      href: "",
      title: "Prestataire",
      status: "QUALIFICATION_IN_PROGRESS",
      tone: "sky",
      cells: ["Prestataire", "IT-AUDIT-SI", "QUALIFICATION_IN_PROGRESS", "VERIFIED", "8", "—", "QUALIFICATION_IN_PROGRESS"],
    });
    expect(row.cells).toEqual(["Prestataire", "IT-AUDIT-SI", "التأهيلات قيد التقدم", "متحقق", "8", "—"]);
  });
});
