import type { ProviderMissionDashboard } from "./model";

type Mission = ProviderMissionDashboard["missions"][number];

export const MISSION_DONE: ReadonlySet<string> = new Set(["COMPLETED", "CANCELLED", "CLOSED"]);
const MILESTONE_DONE: ReadonlySet<string> = new Set(["DONE", "COMPLETED", "ACCEPTED"]);
const DELIVERABLE_TO_HAND_OVER: ReadonlySet<string> = new Set(["PENDING", "IN_PROGRESS", "REJECTED", "CORRECTION_REQUIRED"]);
const MILESTONE_TO_SUBMIT: ReadonlySet<string> = new Set(["PENDING", "IN_PROGRESS", "REJECTED"]);

export type MissionProgress = {
  milestonesDone: number;
  milestonesTotal: number;
  nextMilestone: Mission["milestones"][number] | null;
  deliverablesToHandOver: number;
  /** The one thing the provider can do now; WAIT_CLIENT when everything sent awaits a client decision. */
  nextAction: "DELIVER" | "SUBMIT_MILESTONE" | "CHECKLIST" | "WAIT_CLIENT" | "NONE";
};

/** Where the mission stands, from live obligations only: retired ones never count. */
export function missionProgress(mission: Pick<Mission, "status" | "milestones" | "deliverables" | "checklistItems" | "scopeReconciliationRequired">): MissionProgress {
  const closed = MISSION_DONE.has(mission.status);
  const milestones = mission.milestones.filter((item) => !item.retired);
  const open = milestones
    .filter((item) => !MILESTONE_DONE.has(item.status))
    .sort((left, right) => (left.dueAt ?? "9999").localeCompare(right.dueAt ?? "9999"));
  const deliverables = mission.deliverables.filter((item) => !item.retirement);
  const deliverablesToHandOver = closed ? 0 : deliverables.filter((item) => DELIVERABLE_TO_HAND_OVER.has(item.status)).length;
  const checklistOpen = mission.checklistItems.some((item) => !item.retired && item.status === "PENDING");
  const waiting = open.some((item) => item.status === "SUBMITTED") || deliverables.some((item) => item.status === "SUBMITTED");
  const nextAction = closed || mission.scopeReconciliationRequired ? "NONE"
    : deliverablesToHandOver > 0 ? "DELIVER"
      : checklistOpen ? "CHECKLIST"
        : open.some((item) => MILESTONE_TO_SUBMIT.has(item.status)) ? "SUBMIT_MILESTONE"
          : waiting ? "WAIT_CLIENT" : "NONE";
  return { milestonesDone: milestones.length - open.length, milestonesTotal: milestones.length, nextMilestone: closed ? null : open[0] ?? null, deliverablesToHandOver, nextAction };
}
