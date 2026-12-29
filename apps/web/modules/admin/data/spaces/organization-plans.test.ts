import { describe, expect, it, vi } from "vitest";

const calls: string[][] = [];
vi.mock("@/modules/shared/lib/supabase/server", () => ({
  getSupabaseServerClient: async () => ({
    from: () => ({
      select: () => ({
        in: (_column: string, ids: string[]) => ({
          in: async () => {
            calls.push(ids);
            return {
              error: null,
              data: ids.map((id) => ({ organization_id: id, status: "ACTIVE", subscription_plan_versions: { subscription_plans: { code: "gold" } } })),
            };
          },
        }),
      }),
    }),
  }),
}));

import { loadOrganizationPlanCodes } from "./organization-plans";

describe("loadOrganizationPlanCodes", () => {
  it("splits 250 organizations into chunks of at most 100 and merges every plan", async () => {
    const ids = Array.from({ length: 250 }, (_, index) => `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`);
    const plans = await loadOrganizationPlanCodes(ids);
    expect(calls.map((chunk) => chunk.length)).toEqual([100, 100, 50]);
    expect(plans.size).toBe(250);
    expect(plans.get(ids[0]!)).toBe("GOLD");
  });
});
