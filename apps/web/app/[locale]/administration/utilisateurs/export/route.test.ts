import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ directory: vi.fn() }));
vi.mock("@/modules/admin/data/spaces/actors-repository", () => ({ loadAdminActorDirectory: mocks.directory }));

import { GET } from "./route";

const call = (locale = "fr", query = "") => GET(new Request(`http://localhost/${locale}/administration/utilisateurs/export${query}`), { params: Promise.resolve({ locale }) });

describe("user export", () => {
  beforeEach(() => {
    mocks.directory.mockReset().mockResolvedValue({ users: [], testAccounts: { ids: [], names: [] } });
  });

  it.each([["UNAUTHENTICATED", 401], ["FORBIDDEN", 403], ["UNAVAILABLE", 503]])("returns no file when the directory answers %s", async (reason, status) => {
    mocks.directory.mockResolvedValue({ users: [], testAccounts: { ids: [], names: [] }, reason });
    const response = await call();
    expect(response.status).toBe(status);
    expect(response.headers.get("content-type")).not.toContain("text/csv");
  });

  it("asks for one consistent reading and labels the columns in the page language", async () => {
    const french = await call("fr");
    expect(mocks.directory).toHaveBeenCalledWith(true);
    expect(french.headers.get("cache-control")).toBe("no-store");
    expect(await french.text()).toContain("given_name");
    expect(await (await call("ar")).text()).toContain("البريد الإلكتروني");
  });

  it("answers an unknown language with not found, before reading", async () => {
    expect((await call("de")).status).toBe(404);
    expect(mocks.directory).not.toHaveBeenCalled();
  });
});
