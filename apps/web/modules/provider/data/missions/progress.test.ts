import { describe, expect, it } from "vitest";
import { missionProgress } from "./progress";

type Input = Parameters<typeof missionProgress>[0];
const milestone = (id: string, status: string, dueAt: string | null = null, retired = false) => ({ id, key: id, title: id, status, dueAt, rowVersion: 1, retired });
const deliverable = (status: string, extra: object = {}) => ({ id: "d", key: "d", label: "Film", proofRequired: true, status, currentVersion: 0, versions: [], ...extra }) as unknown as Input["deliverables"][number];
const check = (status: string) => ({ id: "c", status }) as unknown as Input["checklistItems"][number];
const mission = (input: Partial<Input>): Input => ({ status: "ACTIVE", milestones: [], deliverables: [], checklistItems: [], ...input });

describe("missionProgress", () => {
  it("compte les jalons acceptés et prend l’échéance la plus proche", () => {
    const progress = missionProgress(mission({ milestones: [milestone("a", "ACCEPTED"), milestone("c", "PENDING", "2027-03-01T00:00:00Z"), milestone("b", "PENDING", "2027-02-01T00:00:00Z"), milestone("old", "PENDING", "2026-01-01T00:00:00Z", true)] }));
    expect(progress).toMatchObject({ milestonesDone: 1, milestonesTotal: 3, nextAction: "SUBMIT_MILESTONE" });
    expect(progress.nextMilestone?.id).toBe("b");
  });

  it("propose une seule action, dans l’ordre du travail", () => {
    const milestones = [milestone("a", "PENDING")];
    expect(missionProgress(mission({ milestones, deliverables: [deliverable("REJECTED")], checklistItems: [check("PENDING")] })).nextAction).toBe("DELIVER");
    expect(missionProgress(mission({ milestones, deliverables: [deliverable("SUBMITTED")], checklistItems: [check("PENDING")] })).nextAction).toBe("CHECKLIST");
    expect(missionProgress(mission({ milestones: [milestone("a", "SUBMITTED")], deliverables: [deliverable("SUBMITTED")] })).nextAction).toBe("WAIT_CLIENT");
  });

  it("ne demande rien pour une mission terminée, suspendue ou un livrable retiré", () => {
    const open = { milestones: [milestone("a", "PENDING")], deliverables: [deliverable("PENDING")] };
    expect(missionProgress(mission({ ...open, status: "COMPLETED" }))).toMatchObject({ nextAction: "NONE", deliverablesToHandOver: 0, nextMilestone: null });
    expect(missionProgress(mission({ ...open, scopeReconciliationRequired: true })).nextAction).toBe("NONE");
    expect(missionProgress(mission({ deliverables: [deliverable("PENDING", { retirement: {} })] })).nextAction).toBe("NONE");
  });
});
