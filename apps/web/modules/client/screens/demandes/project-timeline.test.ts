import { describe, expect, it } from "vitest";
import { projectTimeline } from "./project-timeline";

const states = (status: Parameters<typeof projectTimeline>[0]) => projectTimeline(status, "fr").stages.map((stage) => stage.state);

describe("projectTimeline", () => {
  it("places each request status on one of the six project stages", () => {
    expect(states("DRAFT")).toEqual(["current", "todo", "todo", "todo", "todo", "todo"]);
    expect(states("RFQ_OPEN")).toEqual(["done", "current", "todo", "todo", "todo", "todo"]);
    expect(states("QUOTES_RECEIVED")).toEqual(["done", "done", "current", "todo", "todo", "todo"]);
    expect(states("CONTRACT_PENDING")).toEqual(["done", "done", "done", "done", "current", "todo"]);
    expect(states("CONTRACTED")).toEqual(["done", "done", "done", "done", "done", "current"]);
  });

  it("gives a single next action with its target", () => {
    expect(projectTimeline("INFORMATION_REQUIRED", "fr").next).toMatchObject({ target: "complete", label: "Compléter la demande" });
    expect(projectTimeline("CLIENT_REVIEW", "fr").next.target).toBe("compare");
    expect(projectTimeline("PROVIDER_SELECTED", "ar").next.target).toBe("contracts");
    expect(projectTimeline("CONTRACTED", "fr").next.target).toBe("missions");
    expect(projectTimeline("MATCHING", "fr").next.target).toBeUndefined();
  });

  it("marks a cancelled, expired or unmatched request as stopped, without a next step", () => {
    for (const status of ["CANCELLED", "EXPIRED", "NO_PROVIDER_AVAILABLE"] as const) {
      const timeline = projectTimeline(status, "fr");
      expect(timeline.stopped).toBe(true);
      expect(timeline.next.target).toBeUndefined();
      expect(timeline.stages.filter((stage) => stage.state === "current")).toHaveLength(0);
    }
  });
});
