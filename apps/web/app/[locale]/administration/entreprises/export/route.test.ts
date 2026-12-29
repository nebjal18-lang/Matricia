import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), dashboard: vi.fn() }));
vi.mock("@/modules/shared/lib/account-security/platform-access", () => ({
  loadMyPlatformAccess: mocks.access,
  hasPlatformRole: (roles: ReadonlySet<string>, allowed: readonly string[]) => allowed.some((role) => roles.has(role)),
}));
vi.mock("@/modules/admin/data/supervision/repository", () => ({ loadAdminSupervisionDashboard: mocks.dashboard }));

import { GET } from "./route";

const organization = { id: "00000000-0000-4000-8000-000000000001", display_name: "=cmd|calc", legal_name: "Atelier, \"Atlas\"", status: "ACTIVE", created_at: "2026-12-01T00:00:00Z", member_count: 2, open_requests: 0, open_disputes: 0, role_codes: ["CLIENT"] };
const call = (locale = "fr", query = "") => GET(new Request(`http://localhost/${locale}/administration/entreprises/export${query}`), { params: Promise.resolve({ locale }) });

describe("company export", () => {
  beforeEach(() => {
    mocks.access.mockReset().mockResolvedValue({ status: "ok", roles: new Set(["MATRICIA_ADMIN"]), requirementSatisfied: true });
    mocks.dashboard.mockReset().mockResolvedValue({ status: "success", value: { organizations: [organization], testAccounts: { ids: [], names: [] } } });
  });

  it("refuses a visitor without reading anything", async () => {
    mocks.access.mockResolvedValue({ status: "error", reason: "UNAUTHENTICATED" });
    expect((await call()).status).toBe(401);
    expect(mocks.dashboard).not.toHaveBeenCalled();
  });

  it.each([
    ["a role that may not export", { roles: new Set(["SUPPORT"]), requirementSatisfied: true }],
    ["a session without the second factor", { roles: new Set(["MATRICIA_ADMIN"]), requirementSatisfied: false }],
  ])("refuses %s without reading anything", async (_label, access) => {
    mocks.access.mockResolvedValue({ status: "ok", ...access });
    expect((await call()).status).toBe(403);
    expect(mocks.dashboard).not.toHaveBeenCalled();
  });

  it("returns no file when the database refuses or fails", async () => {
    mocks.dashboard.mockResolvedValueOnce({ status: "error", reason: "FORBIDDEN" }).mockResolvedValueOnce({ status: "error", reason: "UNAVAILABLE" });
    expect((await call()).status).toBe(403);
    expect((await call()).status).toBe(503);
  });

  it("neutralises spreadsheet formulas, quotes separators and is never cached", async () => {
    const response = await call();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-disposition")).toContain("organisations.csv");
    const body = await response.text();
    expect(body).not.toMatch(/(^|,)"?=cmd/mu);
    expect(body).toContain("\"Atelier, \"\"Atlas\"\"\"");
  });

  it("answers an unknown language with not found", async () => {
    expect((await call("de")).status).toBe(404);
  });
});
