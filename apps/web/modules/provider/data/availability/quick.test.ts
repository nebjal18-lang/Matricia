import { describe, expect, it } from "vitest";
import { quickAvailabilityInputSchema, quickAvailabilityPayload } from "./quick";

describe("quickAvailabilityPayload", () => {
  it("fixes volume for FULL and PAUSED and keeps the declared lead time", () => {
    expect(quickAvailabilityPayload("FULL", { availableUnits: 4, leadTimeDays: 3 })).toEqual({ status: "ready", availableUnits: 0, leadTimeDays: 3 });
    expect(quickAvailabilityPayload("PAUSED", { availableUnits: 4, leadTimeDays: 3 })).toEqual({ status: "ready", availableUnits: null, leadTimeDays: 3 });
    expect(quickAvailabilityPayload("FULL", null)).toEqual({ status: "ready", availableUnits: 0, leadTimeDays: 0 });
  });

  it("reuses the last declared volume for AVAILABLE and LIMITED", () => {
    expect(quickAvailabilityPayload("AVAILABLE", { availableUnits: 5, leadTimeDays: 2 })).toEqual({ status: "ready", availableUnits: 5, leadTimeDays: 2 });
    expect(quickAvailabilityPayload("LIMITED", { availableUnits: 1, leadTimeDays: 7 })).toEqual({ status: "ready", availableUnits: 1, leadTimeDays: 7 });
  });

  it("never invents a volume: AVAILABLE without usable history needs the full form", () => {
    expect(quickAvailabilityPayload("AVAILABLE", null)).toEqual({ status: "details_required" });
    expect(quickAvailabilityPayload("AVAILABLE", { availableUnits: null, leadTimeDays: 2 })).toEqual({ status: "details_required" });
    expect(quickAvailabilityPayload("LIMITED", { availableUnits: 0, leadTimeDays: 2 })).toEqual({ status: "details_required" });
  });

  it("validates the form input strictly", () => {
    const ok = { organizationId: "11111111-1111-4111-8111-111111111111", capacityStatus: "FULL", idempotencyKey: "22222222-2222-4222-8222-222222222222" };
    expect(quickAvailabilityInputSchema.safeParse(ok).success).toBe(true);
    expect(quickAvailabilityInputSchema.safeParse({ ...ok, capacityStatus: "OPEN" }).success).toBe(false);
    expect(quickAvailabilityInputSchema.safeParse({ ...ok, organizationId: "x" }).success).toBe(false);
  });
});
