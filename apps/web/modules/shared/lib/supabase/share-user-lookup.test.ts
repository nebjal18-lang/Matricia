import { describe,expect,it,vi } from "vitest";
import { shareUserLookup } from "./share-user-lookup";

type Answer = { data: { user: { id: string } | null }; error: { message: string } | null };
const reader: Answer = { data: { user: { id: "a" } }, error: null };
const failure: Answer = { data: { user: null }, error: { message: "unavailable" } };

function authWith(getUser: (jwt?: string) => Promise<Answer>) {
  const auth = { getUser };
  shareUserLookup(auth);
  return auth;
}

describe("shareUserLookup", () => {
  it("asks the Auth server once for every loader of a page", async () => {
    const ask = vi.fn(async () => reader);
    const auth = authWith(ask);
    const answers = await Promise.all([auth.getUser(), auth.getUser(), auth.getUser()]);
    expect([...answers, await auth.getUser()].every((answer) => answer.data.user?.id === "a")).toBe(true);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("asks again after a failed answer or a broken connection", async () => {
    const ask = vi.fn<(jwt?: string) => Promise<Answer>>().mockResolvedValueOnce(failure).mockRejectedValueOnce(new Error("network")).mockResolvedValue(reader);
    const auth = authWith(ask);
    expect((await auth.getUser()).error).not.toBeNull();
    await expect(auth.getUser()).rejects.toThrow("network");
    expect((await auth.getUser()).data.user?.id).toBe("a");
  });

  it("never shares the answer given for an explicit token", async () => {
    const ask = vi.fn(async (jwt?: string): Promise<Answer> => (jwt ? { data: { user: { id: jwt } }, error: null } : reader));
    const auth = authWith(ask);
    await auth.getUser();
    expect((await auth.getUser("b")).data.user?.id).toBe("b");
    expect((await auth.getUser()).data.user?.id).toBe("a");
    expect(ask).toHaveBeenCalledTimes(2);
  });
});
