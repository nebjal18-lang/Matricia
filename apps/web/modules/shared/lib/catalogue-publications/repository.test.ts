import { describe, expect, it, vi } from "vitest";

const filters: string[] = [];
const libraries = {
  select: () => libraries,
  neq: (column: string, value: string) => (filters.push(`${column}!=${value}`), libraries),
  order: () => libraries,
  limit: async () => ({ error: null, data: [] }),
};
vi.mock("@/modules/shared/lib/account-security/platform-access", () => ({
  hasPlatformRole: () => true,
  loadMyPlatformAccess: async () => ({ status: "success", roles: new Set(["MATRICIA_ADMIN"]), requirementSatisfied: true, client: { from: () => libraries } }),
}));

import { loadPublicationDashboard } from "./repository";

describe("loadPublicationDashboard", () => {
  it("leaves archived libraries out, so test or retired history cannot block the page", async () => {
    const result = await loadPublicationDashboard();
    expect(filters).toEqual(["status!=ARCHIVED"]);
    expect(result.status).toBe("success");
  });
});
