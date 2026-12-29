import { describe, expect, it } from "vitest";
import { computeProviderQualificationProgress, type ProviderQualificationProgressInput } from "./progress";

const base: ProviderQualificationProgressInput = {
  profileExists: false,
  overallStatus: "UNDER_REVIEW",
  serviceCount: 0,
  documentCount: 0,
  capacityDeclared: false,
  questionnaire: { published: 1, submitted: 0 },
  partnerContractStatus: "NOT_SIGNED",
  activeMissions: 0,
};

describe("computeProviderQualificationProgress", () => {
  it("never reports an incomplete folder as under review", () => {
    const result = computeProviderQualificationProgress(base);
    expect(result.folderState).toBe("incomplete");
    expect(result.completed).toBe(0);
    expect(result.percent).toBe(0);
    expect(result.nextStep).toBe("company");
  });

  it("reports under review only when every step is done", () => {
    const result = computeProviderQualificationProgress({ ...base, profileExists: true, serviceCount: 2, documentCount: 3, capacityDeclared: true, questionnaire: { published: 1, submitted: 1 }, partnerContractStatus: "SIGNED" });
    expect(result.folderState).toBe("under_review");
    expect(result.percent).toBe(100);
    expect(result.nextStep).toBeNull();
  });

  it("treats the questionnaire as done when none is published for a declared service", () => {
    const result = computeProviderQualificationProgress({ ...base, serviceCount: 1, questionnaire: { published: 0, submitted: 0 } });
    expect(result.steps.find((step) => step.id === "questionnaire")?.done).toBe(true);
    expect(computeProviderQualificationProgress({ ...base, questionnaire: { published: 0, submitted: 0 } }).steps.find((step) => step.id === "questionnaire")?.done).toBe(false);
    expect(computeProviderQualificationProgress({ ...base, questionnaire: null }).steps.find((step) => step.id === "questionnaire")?.done).toBe(false);
    expect(computeProviderQualificationProgress({ ...base, questionnaire: { published: 1, submitted: 0 } }).steps.find((step) => step.id === "questionnaire")?.done).toBe(false);
  });

  it("keeps the company step open until the legal identity is sent", () => {
    const company = (identity: ProviderQualificationProgressInput["identity"]) => computeProviderQualificationProgress({ ...base, profileExists: true, identity }).steps[0]?.done;
    expect(company("missing")).toBe(false);
    expect(company("saved")).toBe(false);
    expect(company("submitted")).toBe(true);
    expect(company("verified")).toBe(true);
    expect(company(null)).toBe(true);
  });

  it("asks for the documents before sending a saved identity", () => {
    const saved = { ...base, profileExists: true, identity: "saved" as const };
    expect(computeProviderQualificationProgress(saved).nextStep).toBe("documents");
    expect(computeProviderQualificationProgress({ ...saved, documentCount: 3 }).nextStep).toBe("company");
    expect(computeProviderQualificationProgress({ ...saved, identity: "missing" }).nextStep).toBe("company");
  });

  it("counts the unsigned partner contract as a remaining step", () => {
    const result = computeProviderQualificationProgress({ ...base, profileExists: true, serviceCount: 1, documentCount: 1, capacityDeclared: true, questionnaire: null });
    expect(result.total).toBe(6);
    expect(result.nextStep).toBe("contract");
    expect(result.folderState).toBe("incomplete");
  });

  it("keeps restricted and qualified states from the decision", () => {
    expect(computeProviderQualificationProgress({ ...base, overallStatus: "SUSPENDED" }).folderState).toBe("restricted");
    expect(computeProviderQualificationProgress({ ...base, overallStatus: "ACTIVE" }).folderState).toBe("qualified");
  });

  it("uses information_required only for a complete folder", () => {
    const complete = { ...base, profileExists: true, serviceCount: 1, documentCount: 1, capacityDeclared: true, questionnaire: null, partnerContractStatus: "SIGNED" };
    expect(computeProviderQualificationProgress({ ...complete, overallStatus: "INFORMATION_REQUIRED" }).folderState).toBe("information_required");
    expect(computeProviderQualificationProgress({ ...base, overallStatus: "INFORMATION_REQUIRED" }).folderState).toBe("incomplete");
  });

  it("does not contradict running missions with an unsigned partner contract", () => {
    expect(computeProviderQualificationProgress({ ...base, activeMissions: 2 }).partnerContract).toBe("required_for_new");
    expect(computeProviderQualificationProgress(base).partnerContract).toBe("to_sign");
    expect(computeProviderQualificationProgress({ ...base, partnerContractStatus: "SIGNED", activeMissions: 2 }).partnerContract).toBe("signed");
  });

  it("asks to declare services already delivered in missions", () => {
    expect(computeProviderQualificationProgress({ ...base, activeMissions: 1 }).services).toBe("declare_from_missions");
    expect(computeProviderQualificationProgress(base).services).toBe("none");
    expect(computeProviderQualificationProgress({ ...base, serviceCount: 1 }).services).toBe("declared");
  });

  it("uses the required-documents flag when the server provides it", () => {
    expect(computeProviderQualificationProgress({ ...base, documentCount: 4, requiredDocumentsComplete: false }).steps.find((step) => step.id === "documents")?.done).toBe(false);
  });
  it("keeps the services step open while no intervention region is declared (audit PR-6)", () => {
    const base = { profileExists: true, overallStatus: "QUALIFICATION_IN_PROGRESS", serviceCount: 1, documentCount: 1, capacityDeclared: true, questionnaire: null, partnerContractStatus: "SIGNED", activeMissions: 0 };
    expect(computeProviderQualificationProgress({ ...base, regionCount: 0 }).nextStep).toBe("services");
    expect(computeProviderQualificationProgress({ ...base, regionCount: 2 }).steps.find((step) => step.id === "services")?.done).toBe(true);
    expect(computeProviderQualificationProgress({ ...base, regionCount: null }).steps.find((step) => step.id === "services")?.done).toBe(true);
  });
});
