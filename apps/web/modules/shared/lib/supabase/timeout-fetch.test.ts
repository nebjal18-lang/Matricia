import { afterEach, describe, expect, it, vi } from "vitest";
import { createTimeoutFetch } from "./timeout-fetch";

describe("createTimeoutFetch", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("aborts a request that never answers", async () => {
    vi.stubGlobal("fetch", (_input: unknown, init?: RequestInit) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    }));
    await expect(createTimeoutFetch(20)("https://example.test")).rejects.toBeDefined();
  });

  it("passes through a fast response and keeps the caller's signal", async () => {
    const response = new Response("ok");
    const spy = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", spy);
    const caller = new AbortController();
    await expect(createTimeoutFetch(1000)("https://example.test", { signal: caller.signal })).resolves.toBe(response);
    caller.abort();
    expect((spy.mock.calls[0]![1] as RequestInit).signal?.aborted).toBe(true);
  });
});
