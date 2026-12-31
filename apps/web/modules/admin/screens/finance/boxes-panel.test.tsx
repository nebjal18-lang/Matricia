import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it,vi } from "vitest";
import type { AdminBoxesDashboard } from "@/modules/admin/data/boxes/model";
import { BoxesPanel } from "./boxes-panel";
import { getCommerceMessages } from "./commerce-messages";

vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn()})}));

vi.mock("./commerce-actions", () => ({
  createBenefitAction: async () => ({ status: "idle" }),
  activateBenefitAction: async () => ({ status: "idle" }),
  createBoxAction: async () => ({ status: "idle" }),
  activateBoxAction: async () => ({ status: "idle" }),
  linkPlanBoxAction: async () => ({ status: "idle" }),
  issueCreditsAction: async () => ({ status: "idle" }),
  ensureWalletAction: async () => ({ status: "idle" }),
}));

const dashboard: AdminBoxesDashboard = {
  generated_at: "2026-09-21T08:00:00.000Z",
  capabilities: { can_write: true, can_activate: true },
  benefits: [{
    id: "11111111-1111-4111-8111-111111111111",
    benefit_id: "22222222-2222-4222-8222-222222222222",
    code: "CONSULT_IT",
    version: 1,
    status: "DRAFT",
    benefit_type: "CONSULTATION",
    fulfillment_mode: "RFQ",
    name_fr: "Consultation",
    name_ar: "استشارة",
    credit_cost: "10",
    reference_value_minor: "10000",
    internal_cost_minor: "4000",
    currency: "MAD",
    effective_from: "2026-09-21T00:00:00.000Z",
  }],
  boxes: [{
    id: "33333333-3333-4333-8333-333333333333",
    box_id: "44444444-4444-4444-8444-444444444444",
    code: "GOLD_BOX",
    version: 1,
    status: "DRAFT",
    box_type: "SEMI_CUSTOM",
    name_fr: "Box Gold",
    name_ar: "صندوق ذهب",
    credit_budget: "100",
    cost_low_minor: "1000",
    cost_expected_minor: "2000",
    cost_full_minor: "5000",
    currency: "MAD",
    approval_reference: null,
    effective_from: "2026-09-21T00:00:00.000Z",
    needs_approval: true,
    slots: [{ id: "55555555-5555-4555-8555-555555555555", slot_code: "CORE", slot_kind: "MANDATORY", minimum_selections: 1, maximum_selections: 1 }],
  }],
  plan_matrix: [],
  plans: [],
  wallets: [{
    wallet_id: "66666666-6666-4666-8666-666666666666",
    organization_id: "77777777-7777-4777-8777-777777777777",
    organization_name: "Client Atlas",
    wallet_type: "CLIENT",
    balance: "12",
  }],
  lots: [],
  redemptions: [],
};

const benefit = dashboard.benefits[0]!, box = dashboard.boxes[0]!, organizationId = "77777777-7777-4777-8777-777777777777";
const keys = Object.fromEntries(["benefit", "box", "link", "wallet", benefit.id, box.id].map((name, index) => [name, `99999999-9999-4999-8999-99999999999${index}`]));
const render = (locale: "fr" | "ar", value = dashboard, organization: string | null = organizationId) =>
  renderToStaticMarkup(<BoxesPanel locale={locale} dashboard={value} m={getCommerceMessages(locale)} auditOrganizationId={organization} keys={keys} />);

describe("BoxesPanel", () => {
  it("shows each Box with its cost, its warning and the step to publish it", () => {
    const html = render("fr");
    expect(html).toContain("Box Gold");
    expect(html).toContain("Approbation requise avant publication");
    expect(html).toContain("Publier la Box");
    expect(html).toContain(`name="boxVersionId" value="${box.id}"`);
    expect(html).toContain(`name="idempotencyKey" value="${keys[box.id]}"`);
    expect(html).toContain("Contenu de la Box");
    expect(html).toContain("/fr/administration/finance/credits?organizationId=");
    expect(html).toContain("/fr/administration/avantages/regles");
    for (const code of ["GOLD_BOX", "CONSULT_IT", "SEMI_CUSTOM"]) expect(html).not.toContain(`>${code}`);
  });

  it("reads amounts in dirhams and keeps the internal code out of the forms", () => {
    const html = render("fr");
    expect(html).toContain('name="internalCostMinor"');
    expect(html).toContain('inputMode="decimal"');
    expect(html).not.toContain("centimes");
    expect(html).toMatch(/type="hidden" name="code"/u);
  });

  it("offers no writing form before a company is chosen or without the right", () => {
    expect(render("fr", dashboard, null)).not.toContain("<form");
    expect(render("fr", { ...dashboard, capabilities: { can_write: false, can_activate: false } })).not.toContain("<form");
  });

  it("links a plan only to a published Box", () => {
    expect(render("fr")).toContain("Il faut un abonnement en vente et une Box publiée.");
    const plan = { id: "88888888-8888-4888-8888-888888888888", plan_code: "GOLD", plan_version: 1, version: 1, status: "ACTIVE", currency: "MAD", monthly_price_minor: "50000", monthly_credit_grant: "10" };
    const html = render("fr", { ...dashboard, plans: [plan], boxes: [{ ...box, status: "ACTIVE", needs_approval: false }] });
    expect(html).toContain('name="budgetRule"');
    expect(html).toContain("Lier la Box");
  });

  it("speaks Arabic", () => {
    const html = render("ar");
    expect(html).toContain("صناديقكم");
    expect(html).toContain("صندوق ذهب");
  });
});
