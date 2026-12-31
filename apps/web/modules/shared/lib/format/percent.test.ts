import { describe,expect,it } from "vitest";
import { basisPointsToPercent,percentToBasisPoints } from "./percent";

describe("percentages typed by people", () => {
  it("keeps every value exact both ways", () => {
    for (const points of [0, 5, 50, 750, 1000, 3333, 8000, 9999, 10_000]) expect(percentToBasisPoints(basisPointsToPercent(points))).toBe(points);
  });
  it("accepts a comma or a dot, and refuses the rest", () => {
    expect([percentToBasisPoints("7,5"), percentToBasisPoints("7.05")]).toEqual([750, 705]);
    expect(["101", "-1", "7,555", "", "abc", "100,01"].map(percentToBasisPoints)).toEqual([null, null, null, null, null, null]);
  });
});
