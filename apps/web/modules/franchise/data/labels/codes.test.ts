import { describe, expect, it } from "vitest";
import {
  franchiseAlertTypeLabel,
  franchiseAnswerTypeLabel,
  franchiseCorrectivePlanTitle,
  franchiseMandateRoleLabel,
  franchiseProspectSourceLabel,
  franchiseRequestCodeLabel,
} from "./codes";

describe("franchise code labels", () => {
  it("translates the codes reported raw by the franchise audit, in French and Arabic", () => {
    expect(franchiseAlertTypeLabel("KPI_THRESHOLD", "fr")).toBe("Seuil d’indicateur");
    expect(franchiseAlertTypeLabel("SLA", "ar")).toBe("أجل الخدمة");
    expect(franchiseAnswerTypeLabel("SINGLE_CHOICE", "fr")).toBe("Choix unique");
    expect(franchiseAnswerTypeLabel("LONG_TEXT", "ar")).toBe("نص طويل");
    expect(franchiseAnswerTypeLabel("YES_NO", "fr")).toBe("Oui ou non");
    expect(franchiseMandateRoleLabel("FRANCHISE_VIEWER", "fr")).toBe("Lecture seule");
    expect(franchiseMandateRoleLabel("FRANCHISE_OWNER", "ar")).toBe("مالك الامتياز");
    expect(franchiseRequestCodeLabel("NORMAL", "fr")).toBe("Priorité normale");
    expect(franchiseProspectSourceLabel("TERRAIN", "ar")).toBe("تنقيب ميداني");
  });

  it("never shows an unknown code raw, nor an empty value", () => {
    expect(franchiseAlertTypeLabel("LIBRARY_COVERAGE_GAP", "fr")).toBe("Library coverage gap");
    expect(franchiseAnswerTypeLabel(null, "fr")).toBe("—");
    expect(franchiseMandateRoleLabel("", "ar")).toBe("—");
    expect(franchiseRequestCodeLabel("__proto__", "fr")).toBe("Proto");
  });

  it("titles a corrective plan by its version, not by its technical key", () => {
    expect(franchiseCorrectivePlanTitle(2, "fr")).toBe("Plan correctif — version 2");
    expect(franchiseCorrectivePlanTitle(1, "ar")).toBe("خطة تصحيحية — الإصدار 1");
  });
});
