import { describe,expect,it,vi } from "vitest";
import { loadEveryContractPolicy } from "./load-all";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const policy = (n: number) => ({ id: id(n), kind: "TEMPLATE", code: "A", version: n, library_id: id(99), service_id: null, currency: null, country_code: "MA", title_fr: "Titre", title_ar: "عنوان", data: {}, valid_from: "2026-01-01", valid_until: null, approval_reference: "REF", content_hash: "a".repeat(64), created_by: id(98), decision: null });
const answer = (ids: number[], page: number, has_next: boolean) => ({ data: { policies: ids.map(policy), libraries: [], services: [], page, has_next }, error: null });

describe("every contract policy", () => {
  it("reads all the pages once, without doubles", async () => {
    const read = vi.fn(async (page: number) => (page === 1 ? answer([1, 2], 1, true) : answer([2, 3], 2, false)));
    const result = await loadEveryContractPolicy(read);
    expect(result.status === "success" && result.value.policies.map((row) => row.version)).toEqual([1, 2, 3]);
    expect(read).toHaveBeenCalledTimes(2);
  });
  it("shows no partial figure when a page cannot be read", async () => {
    const read = async (page: number) => (page === 1 ? answer([1], 1, true) : { data: null, error: { code: "42501" } });
    expect(await loadEveryContractPolicy(read)).toEqual({ status: "error", error: { code: "42501" } });
  });
});
