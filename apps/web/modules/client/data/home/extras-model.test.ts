import { describe, expect, it } from "vitest";
import { isEmptyHome, sortByUrgency, toHomeHealth, toHomeSubscription } from "./extras-model";

const counts = { openRequests: 0, quotesToReview: 0, activeMissions: 0, pendingDecisions: 0 };

describe("client home extras", () => {
  it("keeps the 3 weakest dimensions and top recommendations of the latest assessment", () => {
    const health = toHomeHealth({
      locale: "ar",
      run: { id: "r", score: "61.50", rating: "ATTENTION", completedAt: "2026-11-01T00:00:00Z" },
      subscores: [{ key: "OVERALL", score: "10" }, { key: "finance", score: "80" }, { key: "rh", score: "40" }, { key: "it", score: "55" }, { key: "legal", score: "30" }],
      recommendations: [{ id: "a", priority: 1, titleFr: "A", titleAr: "أ" }, { id: "b", priority: 9, titleFr: "B", titleAr: "ب" }],
    });
    expect(health.status).toBe("ready");
    if (health.status !== "ready") return;
    expect(health.priorities.map((item) => item.key)).toEqual(["legal", "rh", "it"]);
    expect(health.recommendations).toEqual([{ id: "b", title: "ب" }, { id: "a", title: "أ" }]);
    expect(toHomeHealth({ locale: "fr", run: null, subscores: [], recommendations: [] })).toEqual({ status: "none" });
  });

  it("computes the remaining trial days and the empty subscription state", () => {
    expect(toHomeSubscription({ now: "2026-12-04T00:00:00Z", canStartTrial: false, subscription: { status: "TRIAL_ACTIVE", currentPeriodEnd: "2026-12-14T12:00:00Z", currentPlan: { code: "GOLD" } } }))
      .toEqual({ status: "ready", state: "TRIAL_ACTIVE", planCode: "GOLD", periodEnd: "2026-12-14T12:00:00Z", trialDaysLeft: 11 });
    expect(toHomeSubscription({ now: "2026-12-04T00:00:00Z", canStartTrial: true, subscription: null })).toEqual({ status: "none", canStartTrial: true });
  });

  it("orders actions by urgency then due date and keeps 3", () => {
    const rows = [
      { id: "m", situation: "MESSAGE", dueAt: null },
      { id: "d2", situation: "DELIVERABLE", dueAt: "2026-12-20T00:00:00Z" },
      { id: "q", situation: "QUOTES", dueAt: "2026-12-05T00:00:00Z" },
      { id: "d1", situation: "DELIVERABLE", dueAt: "2026-12-10T00:00:00Z" },
    ];
    expect(sortByUrgency(rows).map((row) => row.id)).toEqual(["d1", "d2", "q"]);
  });

  it("shows the single welcome screen only when everything is empty and known", () => {
    expect(isEmptyHome({ counts, actionCount: 0, health: { status: "none" }, hasFeaturedProject: false })).toBe(true);
    expect(isEmptyHome({ counts: { ...counts, activeMissions: 1 }, actionCount: 0, health: { status: "none" }, hasFeaturedProject: false })).toBe(false);
    expect(isEmptyHome({ counts: { ...counts, openRequests: null }, actionCount: 0, health: { status: "none" }, hasFeaturedProject: false })).toBe(false);
    expect(isEmptyHome({ counts, actionCount: 1, health: { status: "none" }, hasFeaturedProject: false })).toBe(false);
  });
});
