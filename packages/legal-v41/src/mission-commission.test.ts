import { describe, expect, it } from "vitest";
import { isCompleteMissionCommissionCase, splitMissionCommissionNet } from "./index";

// Reference examples of docs/finance/PROPOSITION_REGLE_COMMISSION_MISSIONS_V2.md (10 000 MAD HT, 300 MAD of fees).
const net = 170_000n;
const split = (f: bigint, n: bigint, a: bigint, p = 0n) => ({ franchiseeMinor: f, neoxaJalilMinor: n, asmaMatriciaMinor: a, invitingProviderMinor: p });

describe("splitMissionCommissionNet", () => {
  it("case A gives 566.67 / 566.67 / 566.66", () => {
    expect(splitMissionCommissionNet(net, { franchisee: 1, neoxaJalil: 1, asmaMatricia: 1, denominator: 3 })).toEqual(split(56_667n, 56_667n, 56_666n));
  });
  it("cases B and C give 283.33 / 708.34 / 708.33", () => {
    expect(splitMissionCommissionNet(net, { franchisee: 2, neoxaJalil: 5, asmaMatricia: 5, denominator: 12 })).toEqual(split(28_333n, 70_834n, 70_833n));
  });
  it("case D gives 0 / 850 / 850 and case E 850 / 850 / 0", () => {
    expect(splitMissionCommissionNet(net, { franchisee: 0, neoxaJalil: 1, asmaMatricia: 1, denominator: 2 })).toEqual(split(0n, 85_000n, 85_000n));
    expect(splitMissionCommissionNet(net, { franchisee: 1, neoxaJalil: 1, asmaMatricia: 0, denominator: 2 })).toEqual(split(85_000n, 85_000n, 0n));
  });
  it("case F splits a 700 MAD net commission 350 / 350", () => {
    expect(splitMissionCommissionNet(70_000n, { franchisee: 0, neoxaJalil: 1, asmaMatricia: 1, denominator: 2 })).toEqual(split(0n, 35_000n, 35_000n));
  });
  it("the introduction bonus gives 283.33 to the inviter, 708.34 / 708.33", () => {
    expect(splitMissionCommissionNet(net, { franchisee: 0, neoxaJalil: 5, asmaMatricia: 5, invitingProvider: 2, denominator: 12 })).toEqual(split(0n, 70_834n, 70_833n, 28_333n));
    expect(splitMissionCommissionNet(net, { franchisee: 2, neoxaJalil: 4, asmaMatricia: 4, invitingProvider: 2, denominator: 12 })).toEqual(split(28_333n, 56_667n, 56_667n, 28_333n));
  });
  it("always sums exactly to the net commission", () => {
    for (let value = 0n; value < 500n; value += 7n) {
      const s = splitMissionCommissionNet(value, { franchisee: 2, neoxaJalil: 4, asmaMatricia: 4, invitingProvider: 2, denominator: 12 });
      expect(s.franchiseeMinor + s.neoxaJalilMinor + s.asmaMatriciaMinor + s.invitingProviderMinor).toBe(value);
    }
  });
  it("refuses shares that do not total 100 % and negative amounts", () => {
    expect(isCompleteMissionCommissionCase({ franchisee: 2, neoxaJalil: 5, asmaMatricia: 4, denominator: 12 })).toBe(false);
    expect(() => splitMissionCommissionNet(net, { franchisee: 2, neoxaJalil: 5, asmaMatricia: 4, denominator: 12 })).toThrow("SHARES_MUST_TOTAL_100");
    expect(() => splitMissionCommissionNet(-1n, { franchisee: 1, neoxaJalil: 1, asmaMatricia: 1, denominator: 3 })).toThrow("NET_COMMISSION_MUST_BE_NON_NEGATIVE");
  });
});
