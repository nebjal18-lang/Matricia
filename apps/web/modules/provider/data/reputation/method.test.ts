import { describe, expect, it } from "vitest";
import { reputationDimensions } from "./model";
import { reputationMethod } from "./method";

describe("reputation method", () => {
  it("explains every criterion once, with the policy weights adding up to 100 %", () => {
    expect(reputationMethod.map((item) => item.dimension).sort()).toEqual([...reputationDimensions].sort());
    expect(reputationMethod.reduce((sum, item) => sum + item.weightPercent, 0)).toBe(100);
  });

  it("gives a measure and a way to progress in French and Arabic", () => {
    for (const item of reputationMethod) {
      expect(item.measure.fr && item.measure.ar && item.improve.fr && item.improve.ar).toBeTruthy();
    }
  });
});
