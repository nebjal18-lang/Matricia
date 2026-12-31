import { beforeEach,describe,it,expect,vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({ finance: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (href: string) => {
    throw new Error(`REDIRECT:${href}`);
  },
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/modules/admin/data/finance/repository", () => ({ loadAdminFinanceDashboard: mocks.finance }));
vi.mock("@/modules/admin/data/pnl/repository", () => ({ loadAdminPnlDashboard: async () => ({ status: "error", reason: "UNAVAILABLE" }) }));
vi.mock("@/modules/admin/data/closure/repository", () => ({ loadAdminClosureDashboard: async () => ({ status: "error", reason: "UNAVAILABLE" }) }));
vi.mock("@/modules/admin/ui/admin-module-page", () => ({
  AdminModulePage: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/modules/admin/screens/finance/finance-panel", () => ({
  FinancePanel: () => <p>Existing financial records remain readable</p>,
}));

import Page from "./page";

const props = (demo?: string) => ({ params: Promise.resolve({ locale: "fr" }), searchParams: Promise.resolve(demo ? { demo } : {}) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.finance.mockResolvedValue({ status: "success", value: {} });
});

describe("finance page", () => {
  it("shows the money of the day first, then late invoices and results on demand", async () => {
    const html = renderToStaticMarkup(await Page(props()));
    expect(html.indexOf("Existing financial records remain readable")).toBeLessThan(html.indexOf('id="cloture"'));
    expect(html).toContain('id="pnl"');
    expect(html).toContain("/fr/administration/finance/rapprochements-couts");
    expect(html).not.toMatch(/<section[^>]*hidden/u);
  });

  it("keeps the rest readable when one source is down", async () => {
    mocks.finance.mockResolvedValue({ status: "error", reason: "UNAVAILABLE" });
    const html = renderToStaticMarkup(await Page(props()));
    expect(html).toContain("Chargement temporairement indisponible");
    expect(html).toContain("Impayés et relevés");
  });

  it("sends a signed-out visitor to the sign-in page", async () => {
    mocks.finance.mockResolvedValue({ status: "error", reason: "UNAUTHENTICATED" });
    await expect(Page(props())).rejects.toThrow(/^REDIRECT:/u);
  });
});
