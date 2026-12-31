import { describe,expect,it } from "vitest";
import { businessReference } from "./business-reference";

describe("businessReference", () => {
  it("shows a reference people can read out", () => {
    expect(businessReference("DEMO_COM_BRAND_KIT")).toBe("COM-BRAND-KIT");
    expect(businessReference("WEB-10")).toBe("WEB-10");
  });
  it("says when there is none", () => {
    expect([businessReference(null), businessReference(" ")]).toEqual(["—", "—"]);
  });
});
