import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ rpc }) }));

import { loadContractSourceAvailability } from "./availability";

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";

describe("loadContractSourceAvailability", () => {
  beforeEach(() => rpc.mockReset());

  it("keeps only versions whose canonical source exists, asking once per id", async () => {
    rpc.mockResolvedValue({ data: [{ contract_version_id: a, available: true }, { contract_version_id: b, available: false }], error: null });
    const result = await loadContractSourceAvailability([a, b, a]);
    expect(rpc).toHaveBeenCalledWith("contract_signature_source_availability_v1", { p_contract_version_ids: [a, b] });
    expect(result && [...result]).toEqual([a]);
  });

  it("skips the read when there is nothing to check", async () => {
    expect(await loadContractSourceAvailability([])).toEqual(new Set());
    expect(rpc).not.toHaveBeenCalled();
  });

  it("reports an unknown state on a read failure or an unexpected shape", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    expect(await loadContractSourceAvailability([a])).toBeNull();
    rpc.mockResolvedValueOnce({ data: [{ contract_version_id: "x", available: "yes" }], error: null });
    expect(await loadContractSourceAvailability([a])).toBeNull();
  });
});
