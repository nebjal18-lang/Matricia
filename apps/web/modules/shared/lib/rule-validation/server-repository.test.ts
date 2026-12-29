import { describe, expect, it, vi } from "vitest";

const selects: string[] = [];
const query = {
  select: (columns: string) => (selects.push(columns), query),
  order: () => query,
  limit: async () => ({ error: null, data: [{ id: "v1", questionnaires: { catalog_libraries: { code: "IT" } } }] }),
};
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: async () => ({ from: () => query }) }));
vi.mock("@/modules/shared/lib/account-security/platform-access", () => ({ hasPlatformRole: () => true, loadMyPlatformAccess: vi.fn() }));
vi.mock("./repository", () => ({ createRuleValidationRepository: (dependencies: unknown) => dependencies }));

import { createServerRuleValidationRepository } from "./server-repository";

describe("questionnaire versions read", () => {
  it("reaches the library through the questionnaire and keeps the shape the screen expects", async () => {
    const dependencies = (await createServerRuleValidationRepository()) as unknown as { versions(): Promise<{ data: unknown }> };
    const response = await dependencies.versions();
    expect(selects[0]).toContain("questionnaires!questionnaire_versions_questionnaire_id_library_id_fkey!inner(catalog_libraries!inner(code))");
    expect(response.data).toEqual([{ id: "v1", catalog_libraries: { code: "IT" } }]);
  });
});
