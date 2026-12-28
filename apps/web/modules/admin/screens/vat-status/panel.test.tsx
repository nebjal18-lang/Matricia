import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ProviderVatStatusPanel } from "@/modules/provider/screens/vat-status/panel";
import { providerVatReviewsSchema, providerVatStatusSchema } from "@/modules/shared/lib/provider-vat/model";
import { ProviderVatReviewPanel } from "./panel";

vi.mock("./actions", () => ({ decideProviderVatStatus: vi.fn(), endProviderVatExemption: vi.fn(), proposeVatExemptionRule: vi.fn() }));
vi.mock("@/modules/provider/screens/vat-status/actions", () => ({ declareProviderVatStatus: vi.fn() }));

const id = (digit: number) => `${String(digit).repeat(8)}-1111-4111-8111-111111111111`;
const declaration = {
  id: id(1),
  version: 1,
  status: "EXEMPT",
  person_kind: "NATURAL_PERSON",
  liability_basis: null,
  effective_from: "2026-01-01",
  option_filed_on: null,
  previously_liable: false,
  turnover_history: [{ year: 2025, turnover_minor: "30000000" }],
  evidence_document_version_id: id(2),
  declared_at: "2026-12-28T10:00:00Z",
  decision: null,
  valid_until: null,
  reason: null,
  ending_reason: null,
};
const reviews = providerVatReviewsSchema.parse({
  exemption_rule: { id: id(3), version: 1, status: "DRAFT", effective_from: "2026-01-01", ceiling_minor: "50000000", reversion_years: "3", option_years: "3", option_delay_days: "30" },
  pending_count: 1,
  items: [{ ...declaration, provider_organization_id: id(4), provider_name: "Atelier Nour", content_hash: "a".repeat(64), declared_by_me: false, validation_reference: null, can_end: false }],
});
const status = providerVatStatusSchema.parse({
  can_declare: true,
  today: "2026-12-28",
  current_status: null,
  blocked_reason: null,
  ceiling_minor: "50000000",
  declarations: [],
  evidence_options: [{ id: id(2), code: "CA_ANNUEL", version_number: 1 }],
});

describe("provider VAT status screens", () => {
  it.each(["fr", "ar"] as const)("lets finance read the proof and decide in %s", (locale) => {
    const html = renderToStaticMarkup(<ProviderVatReviewPanel locale={locale} data={reviews} today="2026-12-28" />);
    expect(html).toContain("Atelier Nour");
    expect(html).toContain(`/api/provider/documents/${id(2)}`);
    expect(html).toContain('value="VALIDATED"');
    expect(html).toContain('value="REJECTED"');
    expect(html).toContain('name="validUntil"');
  });

  it.each(["fr", "ar"] as const)("lets finance version the rule and end a validated exemption in %s", (locale) => {
    const validated = { ...reviews, items: reviews.items.map((item) => ({ ...item, decision: "VALIDATED" as const, validation_reference: "CTRL-1", reason: "Contrôle effectué", can_end: true })) };
    const html = renderToStaticMarkup(<ProviderVatReviewPanel locale={locale} data={validated} today="2026-12-28" />);
    for (const name of ["ceiling", "reversionYears", "optionYears", "delayDays", "effectiveFrom", "legalReference", "changeReason", "endsOn"]) expect(html).toContain(`name="${name}"`);
    expect(html).toContain('value="500000"');
    expect(html).toContain('min="2026-12-28"');
  });

  it("offers no ending for an exemption that cannot be ended", () => {
    expect(renderToStaticMarkup(<ProviderVatReviewPanel locale="fr" data={reviews} today="2026-12-28" />)).not.toContain('name="endsOn"');
  });

  it("offers no decision to the person who declared", () => {
    const own = { ...reviews, items: reviews.items.map((item) => ({ ...item, declared_by_me: true })) };
    expect(renderToStaticMarkup(<ProviderVatReviewPanel locale="fr" data={own} today="2026-12-28" />)).not.toContain('value="VALIDATED"');
  });

  it.each(["fr", "ar"] as const)("asks the provider for the situation, the date and a proof in %s", (locale) => {
    const html = renderToStaticMarkup(<ProviderVatStatusPanel locale={locale} organizationId={id(4)} data={status} requestKey={id(5)} documentsHref="/documents" />);
    for (const name of ["situation", "effectiveFrom", "evidenceId", "turnover_2025", "accuracy"]) expect(html).toContain(`name="${name}"`);
  });

  it("closes the form while a declaration awaits finance or for a read-only role", () => {
    for (const data of [{ ...status, declarations: [providerVatStatusSchema.shape.declarations.element.parse(declaration)] }, { ...status, can_declare: false }]) {
      expect(renderToStaticMarkup(<ProviderVatStatusPanel locale="fr" organizationId={id(4)} data={data} requestKey={id(5)} documentsHref="/documents" />)).not.toContain('name="evidenceId"');
    }
  });
});
