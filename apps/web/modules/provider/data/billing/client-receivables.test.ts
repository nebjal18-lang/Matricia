import { describe, expect, it } from "vitest";
import { computeClientReceivables, totalReceivables } from "./client-receivables";

const missions = [
  { id: "m1", label: "Audit", status: "COMPLETED", currency: "MAD", priceMinor: "1000000" },
  { id: "m2", label: "Migration", status: "ACTIVE", currency: "MAD", priceMinor: "250050" },
  { id: "m3", label: "Support", status: "COMPLETED", currency: "EUR", priceMinor: "90000" },
];

describe("client receivables", () => {
  it("subtracts declared receipts from the contract price, in minor units", () => {
    const rows = computeClientReceivables(missions, [{ missionId: "m1", grossAmountMinor: "400000" }, { missionId: "m1", grossAmountMinor: "100000" }]);
    expect(rows.find((row) => row.missionId === "m1")).toMatchObject({ receivedMinor: "500000", remainingMinor: "500000", billableNow: true });
    expect(rows.find((row) => row.missionId === "m2")?.billableNow).toBe(false);
  });

  it("drops a mission fully collected and never goes negative", () => {
    const rows = computeClientReceivables(missions, [{ missionId: "m3", grossAmountMinor: "95000" }]);
    expect(rows.map((row) => row.missionId)).toEqual(["m1", "m2"]);
  });

  it("totals per currency without mixing currencies", () => {
    expect(totalReceivables(computeClientReceivables(missions, []))).toEqual([
      { currency: "EUR", amountMinor: "90000" },
      { currency: "MAD", amountMinor: "1250050" },
    ]);
  });

  it("keeps exact amounts beyond the float range", () => {
    const big = computeClientReceivables([{ id: "x", label: "x", status: "COMPLETED", currency: "MAD", priceMinor: "9007199254740993" }], [{ missionId: "x", grossAmountMinor: "1" }]);
    expect(big[0]?.remainingMinor).toBe("9007199254740992");
  });
});
