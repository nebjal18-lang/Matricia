import { describe, expect, it } from "vitest";
import { knownCodeLabel, readableRowTitle } from "./code-labels";
import { cellText } from "./view-model";

describe("admin code labels", () => {
  it("reads the code inside a title and keeps the names", () => {
    expect(readableRowTitle("Atlas Conseil · IDENTITY_LEGAL", "fr")).toBe("Atlas Conseil · Registre de commerce");
    expect(readableRowTitle("Atlas Conseil · VISUAL_FISCAL", "fr")).toBe("Atlas Conseil · Document fiscal");
    expect(readableRowTitle("Delivery Delay", "ar")).toBe("تأخر التسليم");
    expect(readableRowTitle("Hôtel Bayt Al Bahar", "fr")).toBe("Hôtel Bayt Al Bahar");
  });

  it("leaves a lone unknown code to its own status label", () => {
    expect(readableRowTitle("QUALIFICATION_IN_PROGRESS", "fr")).toBe("QUALIFICATION_IN_PROGRESS");
    expect(knownCodeLabel("QUALIFICATION_IN_PROGRESS", "fr")).toBeNull();
  });

  it("turns list cells into words, one code or several, and never changes other text", () => {
    expect(cellText("MEDIATION_REVIEW", "fr")).toBe("Médiation en cours");
    expect(cellText("CAPACITY_INSUFFICIENT, PROFILE_INCOMPLETE", "fr")).toBe("Capacité insuffisante, Profil incomplet");
    expect(cellText("COM-STRATEGY", "fr")).toBe("COM-STRATEGY");
    expect(cellText("2027-01-21", "fr")).toBe("21 janv. 2027");
    expect(cellText("2026-12-31T00:00:00.000Z", "fr")).toBe("31 déc. 2026, 00:00");
    expect(cellText("", "fr")).toBe("—");
  });
});
