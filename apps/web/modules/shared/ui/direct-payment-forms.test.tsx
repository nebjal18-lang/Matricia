import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it,vi } from "vitest";
import { directPaymentCopy } from "@/modules/shared/lib/finance/direct-payment";
import { AllocatePaymentsPanel,CommissionReceiptsPanel,type AllocationCandidate } from "./direct-payment-forms";

vi.mock("@/modules/shared/lib/finance/direct-payment-actions", () => ({
  allocateCommissionAction: vi.fn(), declareDirectPaymentAction: vi.fn(), decideDirectPaymentAction: vi.fn(), recordCommissionReceiptAction: vi.fn(),
}));

const candidate: AllocationCandidate = {
  id: "p1", missionId: "m1", clientName: "Client SARL", providerName: "Sous-traitant SARL", contractualMinor: "1200000", paidMinor: "1200000", currency: "MAD",
  paidAt: "2026-12-24T11:00:00Z", method: "BANK_TRANSFER", reference: "VIR-1", decision: "CONFIRMED", decisionReason: null, recordedByCurrentUser: false,
  suggestedFranchiseId: null, suggestedPriceMinor: "1000000", itMission: false,
};
const receivable = {
  allocationId: "a1", clientName: "Client SARL", providerName: "Sous-traitant SARL", paymentReference: "VIR-1",
  commissionMinor: "200000", receivedMinor: "50000", outstandingMinor: "150000", currency: "MAD", paidAt: "2026-12-24T11:00:00Z",
};

describe("commission allocation form", () => {
  it("proposes the price without VAT, never the amount paid with VAT", () => {
    const html = renderToStaticMarkup(<AllocatePaymentsPanel locale="fr" payments={[candidate]} />);
    expect(html).toContain('value="10000.00"');
    expect(html).not.toContain('value="12000.00"');
  });

  for (const locale of ["fr", "ar"] as const) it(`tells who shares an IT commission, and only then (${locale})`, () => {
    const c = directPaymentCopy(locale);
    const it = renderToStaticMarkup(<AllocatePaymentsPanel locale={locale} payments={[{ ...candidate, itMission: true, suggestedFranchiseId: "f-it" }]} />);
    expect(it).toContain(c.allocateIt);
    expect(it).toContain('value="f-it"');
    expect(renderToStaticMarkup(<AllocatePaymentsPanel locale={locale} payments={[candidate]} />)).not.toContain(c.allocateIt);
  });

  it("explains why an IT mission waits when no IT franchise is active, without a form bound to fail", () => {
    const html = renderToStaticMarkup(<AllocatePaymentsPanel locale="fr" payments={[{ ...candidate, itMission: true }]} />);
    expect(html).toContain("aucune franchise IT n’est en activité");
    expect(html).not.toContain("<form");
  });
});

describe("commission receipts panel", () => {
  for (const locale of ["fr", "ar"] as const) it(`shows what is left to receive, with a labelled form (${locale})`, () => {
    const html = renderToStaticMarkup(<CommissionReceiptsPanel locale={locale} receivables={[receivable]} canWrite />);
    expect(html).toContain('value="1500.00"');
    expect(html).toContain('name="reference"');
    expect(html.match(/<label/g)).toHaveLength(4);
  });
  it("stays read-only without the finance right", () => {
    const html = renderToStaticMarkup(<CommissionReceiptsPanel locale="fr" receivables={[receivable]} canWrite={false} />);
    expect(html).toContain("Reste à encaisser");
    expect(html).not.toContain("<form");
  });
  it("never announces an empty list when the reading failed", () => {
    const failed = renderToStaticMarkup(<CommissionReceiptsPanel locale="fr" receivables={null} canWrite />);
    expect(failed).toContain('role="alert"');
    expect(failed).not.toContain("Aucune commission en attente");
    expect(renderToStaticMarkup(<CommissionReceiptsPanel locale="fr" receivables={[]} canWrite />)).toContain("Aucune commission en attente");
  });
});
