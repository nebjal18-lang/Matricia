import { describe, expect, it } from "vitest";
import {
  computeClientHomeCounts,
  countMissionDecisions,
  isOpenMilestone,
  toClientDeadlineRows,
  toClientHomeInsights,
} from "./view-model";

const now = "2026-12-04T09:00:00.000Z";

const mission = {
  status: "ACTIVE",
  milestones: [
    { title: "Jalon livré", status: "ACCEPTED", dueAt: "2026-11-01T00:00:00.000Z" },
    { title: "Jalon 1", status: "PENDING", dueAt: null },
  ],
  deliverables: [{ status: "SUBMITTED" }, { status: "SUBMITTED" }, { status: "ACCEPTED" }],
};

describe("client home aligned on Projets & missions", () => {
  it("counts submitted deliverables and submitted milestones as decisions", () => {
    expect(countMissionDecisions(mission)).toBe(2);
    expect(countMissionDecisions({ milestones: [{ status: "SUBMITTED" }], deliverables: [] })).toBe(1);
  });

  it("treats only PENDING, IN_PROGRESS and SUBMITTED milestones as open", () => {
    expect(["PENDING", "IN_PROGRESS", "SUBMITTED"].every(isOpenMilestone)).toBe(true);
    expect(["ACCEPTED", "REJECTED", "DONE"].some(isOpenMilestone)).toBe(false);
  });

  it("reports pending decisions of active missions only", () => {
    const counts = computeClientHomeCounts({
      actionItems: [],
      now,
      missions: [mission, { ...mission, status: "COMPLETED" }],
    });
    expect(counts.activeMissions).toBe(1);
    expect(counts.pendingDecisions).toBe(2);
  });

  it("keeps an open milestone without due date as the next milestone", () => {
    const insights = toClientHomeInsights({ actionItems: [], milestones: mission.milestones, now });
    expect(insights.nextMilestoneTitle).toBe("Jalon 1");
    expect(insights.nextMilestoneDue).toBeNull();
    const rows = toClientDeadlineRows({
      items: [],
      milestone: { title: "Jalon 1", dueAt: null },
      missionsHref: "/fr/client/missions",
      now,
      organizationQuery: "",
    });
    expect(rows).toEqual([{ id: "milestone", title: "Jalon 1", href: "/fr/client/missions", dueAt: null }]);
  });
});
