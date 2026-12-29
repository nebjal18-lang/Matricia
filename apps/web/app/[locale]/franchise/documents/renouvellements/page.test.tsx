import { describe, expect, it, vi } from "vitest";

const nested = vi.hoisted(() => vi.fn(async () => null));
vi.mock("@/modules/franchise/screens/spaces/nested-screens", () => ({ FranchiseNestedPage: nested }));

import FranchiseDocumentRenewalsPage from "./page";

describe("route documents/renouvellements", () => {
  it.each(["fr", "ar"])("sert la vue imbriquée des renouvellements au lieu du détail de document (%s)", async (locale) => {
    const query = { organizationId: "4b84270e-e218-45e9-b9c7-d4727dabecb6", franchiseId: "93824bab-2ce0-47e0-b550-43342ccaf1bf" };
    await FranchiseDocumentRenewalsPage({ params: Promise.resolve({ locale }), searchParams: Promise.resolve(query) });
    const [{ params, searchParams }] = nested.mock.lastCall as unknown as [{ params: Promise<{ locale: string; slug: string[] }>; searchParams: Promise<unknown> }];
    await expect(params).resolves.toEqual({ locale, slug: ["documents", "renouvellements"] });
    await expect(searchParams).resolves.toEqual(query);
  });
});
