import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Page from "./page";

const mocks = vi.hoisted(() => ({ context: vi.fn(), load: vi.fn() }));
vi.mock("next/navigation", async (original) => ({ ...await original<typeof import("next/navigation")>(), redirect: (href: string) => { throw new Error(`REDIRECT:${href}`); }, notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("@/modules/admin/ui/sensitive-page-context", () => ({ sensitivePageContext: mocks.context }));
vi.mock("@/modules/admin/data/mission-commission/repository", () => ({ loadMissionCommissionDashboard: mocks.load }));
vi.mock("@/modules/shared/lib/finance/direct-payment-data", () => ({ loadAllocationCandidates: async () => [], loadCommissionReceivables: async () => [] }));
vi.mock("@/modules/admin/screens/finance/mission-commission-actions", () => ({ proposeMissionCommissionRuleAction: vi.fn(), decideMissionCommissionRuleAction: vi.fn() }));

const id = "11111111-1111-4111-8111-111111111111";
const rule = (version: number, status: "APPROVED" | "PENDING") => ({
  id: version === 1 ? id : "33333333-3333-4333-8333-333333333333", version, commission_rate_bps: version === 1 ? 2000 : 1500, provider_client_commission_rate_bps: 1000,
  fee_categories: ["PAYMENT_FEE", "MISSION_REFUND", "MISSION_CREDIT_NOTE"], effective_from: "2026-12-05T23:00:00Z", reason: "Règle V2 adoptée",
  content_hash: "a".repeat(64), proposed_by: null, proposed_at: "2026-12-05T23:00:00Z", status,
  effective_at: status === "APPROVED" ? "2026-12-05T23:00:00Z" : null, decided_at: null, decision_reason: null, self_approved_in_bootstrap: false,
  cases: [
    { case_code: "A", franchisee: 1, neoxa_jalil: 1, asma_matricia: 1, inviting_provider: 0, denominator: 3 },
    { case_code: "B", franchisee: 2, neoxa_jalil: 5, asma_matricia: 5, inviting_provider: 0, denominator: 12 },
    { case_code: "C", franchisee: 2, neoxa_jalil: 5, asma_matricia: 5, inviting_provider: 0, denominator: 12 },
    { case_code: "D", franchisee: 0, neoxa_jalil: 1, asma_matricia: 1, inviting_provider: 0, denominator: 2 },
    { case_code: "E", franchisee: 1, neoxa_jalil: 1, asma_matricia: 0, inviting_provider: 0, denominator: 2 },
    { case_code: "F", franchisee: 0, neoxa_jalil: 1, asma_matricia: 1, inviting_provider: 0, denominator: 2 },
    { case_code: "F_FRANCHISE", franchisee: 2, neoxa_jalil: 5, asma_matricia: 5, inviting_provider: 0, denominator: 12 },
    { case_code: "PRIME", franchisee: 0, neoxa_jalil: 5, asma_matricia: 5, inviting_provider: 2, denominator: 12 },
    { case_code: "PRIME_FRANCHISE", franchisee: 2, neoxa_jalil: 4, asma_matricia: 4, inviting_provider: 2, denominator: 12 },
  ],
});
const share = (f: string, n: string, a: string, p = "0") => [
  { beneficiary_code: "FRANCHISEE", amount_minor: f }, { beneficiary_code: "NEOXA_JALIL", amount_minor: n }, { beneficiary_code: "ASMA_MATRICIA", amount_minor: a }, { beneficiary_code: "INVITING_PROVIDER", amount_minor: p },
];
const dashboard = (canWrite: boolean) => ({
  active: rule(1, "APPROVED"),
  can_write: canWrite,
  versions: [rule(2, "PENDING"), rule(1, "APPROVED")],
  example: { price_ex_tax_minor: "1000000", fees_minor: "30000", cases: [
    { case_code: "A", commission_minor: "200000", net_commission_minor: "170000", subcontractor_minor: "800000", shares: share("56667", "56667", "56666") },
    { case_code: "B", commission_minor: "200000", net_commission_minor: "170000", subcontractor_minor: "800000", shares: share("28333", "70834", "70833") },
    { case_code: "F", commission_minor: "100000", net_commission_minor: "70000", subcontractor_minor: "900000", shares: share("0", "35000", "35000") },
    { case_code: "PRIME", commission_minor: "200000", net_commission_minor: "170000", subcontractor_minor: "800000", shares: share("0", "70834", "70833", "28333") },
  ] },
});
const props = (locale = "fr", resultat?: string) => ({ params: Promise.resolve({ locale }), searchParams: Promise.resolve(resultat ? { resultat } : {}) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.context.mockResolvedValue({ status: "authorized", access: { client: { rpc: vi.fn() } }, wrap: (children: ReactNode) => <div data-admin-shell>{children}</div> });
  mocks.load.mockResolvedValue({ status: "success", value: dashboard(true) });
});

for (const locale of ["fr", "ar"] as const) describe(`Mission commission rule page ${locale}`, () => {
  it("renders the active version, the server example, history and both forms inside the protected admin context", async () => {
    const html = renderToStaticMarkup(await Page(props(locale)));
    expect(mocks.context).toHaveBeenCalledWith(expect.objectContaining({ locale, active: "finance", roles: expect.arrayContaining(["FINANCE_MANAGER", "READ_ONLY_AUDITOR"]) }));
    expect(html).toContain("data-admin-shell");
    expect(html).toContain("20 %");
    expect(html).toContain("80 %");
    expect(html).toContain("2/12");
    expect(html).toContain(locale === "fr" ? "708,34\u00a0MAD" : "708,34\u00a0د.م.");
    expect(html).toContain("566");
    expect(html).toContain("V2");
    expect(html).toContain('name="ruleVersionId"');
    expect(html).toContain('name="E.asma_matricia"');
    expect(html).toContain('name="PRIME.inviting_provider"');
    expect(html).toContain('name="providerClientRate"');
    expect(html).toContain("10 %");
    expect(html).toContain(locale === "fr" ? "283,33\u00a0MAD" : "283,33\u00a0د.م.");
    expect(html).toContain(locale === "fr" ? "350,00\u00a0MAD" : "350,00\u00a0د.م.");
    expect(html).toContain('name="reason"');
    expect(html.match(/<label/g)?.length ?? 0).toBeGreaterThan(20);
  });
  it("shows a read-only note when the server says the actor cannot write", async () => {
    mocks.load.mockResolvedValue({ status: "success", value: dashboard(false) });
    const html = renderToStaticMarkup(await Page(props(locale)));
    expect(html).not.toContain('name="rate"');
    expect(html).not.toContain('name="ruleVersionId"');
    expect(html).toContain('role="note"');
  });
  it("announces the result of the last action and never calls the loader when blocked", async () => {
    const html = renderToStaticMarkup(await Page(props(locale, "SHARES_NOT_100")));
    expect(html).toContain('role="status"');
    mocks.context.mockResolvedValue({ status: "blocked", view: <p>BLOCKED</p> });
    mocks.load.mockClear();
    expect(renderToStaticMarkup(await Page(props(locale)))).toContain("BLOCKED");
    expect(mocks.load).not.toHaveBeenCalled();
  });
});
