import { describe, expect, it } from "vitest";
import type { ProviderHomeSnapshot } from "./repository";
import { resolveProviderHomeView } from "./stage";
import type { ProviderQualificationProgress } from "@/modules/provider/data/qualification/progress";

const counts = { consultationsDue: 0, quotesInProgress: 0, activeMissions: 0, deliverablesDue: 0, invoicesOutstanding: 0 };
const progress = (folderState: ProviderQualificationProgress["folderState"]): ProviderQualificationProgress => ({
  steps: [], completed: 2, total: 5, percent: 40, nextStep: "documents", folderState, partnerContract: "to_sign", services: "declared",
});
const snapshot = (stage: "new" | "qualified" | "blocked" | null, qualification: ProviderQualificationProgress | null): ProviderHomeSnapshot => ({
  status: "success", stage, counts, blockers: [], organizationName: "Atlas", organizationId: "org",
  consultations: [], capacity: { status: "OPEN", domains: "—", zones: "—" }, reputation: { published: 0, latest: null }, qualification, matriciaBalance: null, profileComplete: true, treatItems: [],
});

describe("resolveProviderHomeView", () => {
  it("shows the qualification journey while the folder is incomplete", () => {
    expect(resolveProviderHomeView(snapshot("new", progress("incomplete")))).toBe("unqualified");
    expect(resolveProviderHomeView(snapshot("blocked", progress("under_review")))).toBe("unqualified");
  });
  it("shows the work home once qualified", () => {
    expect(resolveProviderHomeView(snapshot("qualified", progress("qualified")))).toBe("qualified");
    expect(resolveProviderHomeView(snapshot("qualified", null))).toBe("qualified");
  });
  it("shows the restriction home when activity is restricted", () => {
    expect(resolveProviderHomeView(snapshot("qualified", progress("restricted")))).toBe("restricted");
  });
  it("reports an unavailable snapshot instead of guessing a stage", () => {
    expect(resolveProviderHomeView(undefined)).toBe("unavailable");
    expect(resolveProviderHomeView({ status: "error", reason: "UNAVAILABLE", counts, blockers: [] })).toBe("unavailable");
    expect(resolveProviderHomeView(snapshot(null, null))).toBe("unavailable");
  });
});
