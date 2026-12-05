import { describe, expect, it } from "vitest";
import { readableWorkOrganization } from "./view-model";

describe("readableWorkOrganization", () => {
  it("retire les empreintes hexadécimales et les uuid", () => {
    expect(readableWorkOrganization("P05 E2E rôles P24-P26 694d4e9dc9e740eaaaafe02665aaf082", "fr")).not.toMatch(/[0-9a-f]{16,}/u);
    expect(readableWorkOrganization("Atlas Conseil", "fr")).toBe("Atlas Conseil");
    expect(readableWorkOrganization("694d4e9dc9e740eaaaafe02665aaf082", "ar")).toBe("مؤسسة غير مبيّنة");
  });
});
