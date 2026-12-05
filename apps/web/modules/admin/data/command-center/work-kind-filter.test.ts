import { describe, expect, it } from "vitest";
import type { AdminWorkItem } from "./model";
import { filterWorkItemsByKind, parseWorkKindFilter, workKindFilterLabel } from "./work-kind-filter";

const item = (sourceKind: string) => ({ id: sourceKind, sourceKind }) as AdminWorkItem;

describe("work-kind-filter", () => {
  it("n’accepte que les vues connues", () => {
    expect(parseWorkKindFilter("exceptions")).toBe("exceptions");
    expect(parseWorkKindFilter("signalements")).toBe("signalements");
    expect(parseWorkKindFilter("autre")).toBeNull();
    expect(parseWorkKindFilter(undefined)).toBeNull();
  });

  it("filtre exceptions et signalements", () => {
    const items = [item("EXCEPTION"), item("RISK_FLAG"), item("APPROVAL")];
    expect(filterWorkItemsByKind(items, "exceptions").map((row) => row.id)).toEqual(["EXCEPTION"]);
    expect(filterWorkItemsByKind(items, "signalements").map((row) => row.id)).toEqual(["RISK_FLAG"]);
  });

  it("rappelle qu’un signalement ne sanctionne jamais seul", () => {
    expect(workKindFilterLabel("signalements", "fr")).toContain("Aucun signalement ne sanctionne seul");
  });
});
