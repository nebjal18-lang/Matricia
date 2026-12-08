import { describe, expect, it } from "vitest";
import { adminDemoToggleQuery, isAdminDemoRevealed } from "./demo-visibility";

describe("admin demo visibility (D3)", () => {
  it("hides demo rows by default", () => {
    expect(isAdminDemoRevealed("")).toBe(false);
    expect(isAdminDemoRevealed("?organizationId=abc")).toBe(false);
    expect(isAdminDemoRevealed({})).toBe(false);
  });

  it("reveals demo rows only on the explicit setting", () => {
    expect(isAdminDemoRevealed("?demo=1")).toBe(true);
    expect(isAdminDemoRevealed("demo=1&organizationId=abc")).toBe(true);
    expect(isAdminDemoRevealed({ demo: "1" })).toBe(true);
    expect(isAdminDemoRevealed({ demo: ["1"] })).toBe(true);
    expect(isAdminDemoRevealed("?demo=true")).toBe(false);
  });

  it("adds and removes the setting without touching other parameters", () => {
    expect(adminDemoToggleQuery("?organizationId=abc", true)).toBe("?organizationId=abc&demo=1");
    expect(adminDemoToggleQuery("?organizationId=abc&demo=1", false)).toBe("?organizationId=abc");
    expect(adminDemoToggleQuery("", true)).toBe("?demo=1");
    expect(adminDemoToggleQuery("?demo=1", false)).toBe("");
  });
});
