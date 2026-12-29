import { describe, expect, it } from "vitest";
import { isDemoAccountEmail } from "./demo-account";

describe("isDemoAccountEmail", () => {
  it("recognises reserved demo domains only", () => {
    expect(isDemoAccountEmail("demo.franchise@matricia.test")).toBe(true);
    expect(isDemoAccountEmail("Fixture@Example.INVALID")).toBe(true);
    expect(isDemoAccountEmail("gerant@atlas-logistique.ma")).toBe(false);
    expect(isDemoAccountEmail("someone@test.ma")).toBe(false);
    expect(isDemoAccountEmail(null)).toBe(false);
  });
});
