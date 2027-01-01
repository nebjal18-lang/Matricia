import { describe, expect, it, vi } from "vitest";

const calls: string[][] = [];
const selects: string[] = [];
vi.mock("@/modules/shared/lib/supabase/server", () => ({
  getSupabaseServerClient: async () => ({
    from: () => ({
      select: (columns: string) => (selects.push(columns), {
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
    expect(plans?.size).toBe(250);
    expect(plans?.get(ids[0]!)).toBe("GOLD");
  });

  it("names the current plan version, so the database can follow the link", async () => {
    await loadOrganizationPlanCodes(["00000000-0000-4000-8000-000000000001"]);
    expect(selects.at(-1)).toContain("subscription_plan_versions!subscriptions_plan_version_id_fkey(");
  });
});
