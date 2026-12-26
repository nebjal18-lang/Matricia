import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CorePotWorkspace } from "@/modules/admin/data/core-pot/model";
import { CorePotScreen } from "./core-pot-screen";
import { corePotCopy } from "./core-pot-copy";

vi.mock("./core-pot-actions", () => ({
  openCorePotAction: vi.fn(), addCorePotReceiptsAction: vi.fn(), addCorePotExpenseAction: vi.fn(), closeCorePotPeriodAction: vi.fn(),
  prepareCorePotPaymentAction: vi.fn(), cancelCorePotPaymentAction: vi.fn(), confirmCorePotPaymentAction: vi.fn(),
}));

const id = (suffix: string) => `00000000-0000-4000-8000-0000000000${suffix}`;

const base: CorePotWorkspace = {
  asOf: "2026-12-26T10:00:00.123456+00:00",
  today: "2026-12-26",
  canWrite: true,
  rule: { id: id("01"), version: 1, effectiveFrom: "2026-11-12", neoxaBps: 5000, asmaBps: 5000 },
  books: [{ id: id("02"), organizationName: "Plateforme", currency: "MAD", status: "OPEN" }],
  organizations: [],
  bookId: id("02"),
  open: { revenueMinor: "40000", costsMinor: "4000", remainderMinor: "36000", count: 3 },
  entries: [{ id: id("03"), date: "2026-11-14", effect: "COST", category: "MARKETING_COST", amountMinor: "4000", reason: "Facture 12", payerName: null, closed: false, reversed: false }],
  entryCount: 1,
  closures: [{ id: id("04"), periodStart: "2026-11-12", periodEnd: "2026-11-30", version: 1, revenueMinor: "40000", costsMinor: "4000", remainderMinor: "36000", neoxaMinor: "18000", asmaMinor: "18000", closedAt: "2026-12-01T09:00:00+00:00", needsRecalculation: true }],
  balances: { neoxaDueMinor: "18000", asmaDueMinor: "18000", neoxaPaidMinor: "0", asmaPaidMinor: "0" },
  payouts: [],
  pendingPayments: [
    { journalId: id("05"), beneficiary: "NEOXA_JALIL", amountMinor: "1000", paidOn: "2026-12-20", reference: "VIR-1", preparedByMe: true },
    { journalId: id("06"), beneficiary: "ASMA_MATRICIA", amountMinor: "2000", paidOn: "2026-12-21", reference: "VIR-2", preparedByMe: false },
  ],
  candidates: [{ kind: "SUBSCRIPTION", ledgerId: "9001", journalId: id("07"), amountMinor: "10000", date: "2026-11-14", payerName: "Client Un" }],
  candidateCount: 1,
};

const empty: CorePotWorkspace = {
  ...base, books: [], bookId: null, organizations: [{ id: id("08"), name: "Matricia" }],
  open: { revenueMinor: "0", costsMinor: "0", remainderMinor: "0", count: 0 }, entries: [], entryCount: 0, closures: [],
  balances: { neoxaDueMinor: "0", asmaDueMinor: "0", neoxaPaidMinor: "0", asmaPaidMinor: "0" }, pendingPayments: [], candidates: [], candidateCount: 0,
};

const render = (data: CorePotWorkspace, locale: "fr" | "ar" = "fr", result: string | null = null) =>
  renderToStaticMarkup(<CorePotScreen locale={locale} data={data} result={result} counts={null} />);

describe("caisse 50/50 screen", () => {
  for (const locale of ["fr", "ar"] as const) {
    const c = corePotCopy[locale];
    it(`asks to open the pot with an explicit confirmation in ${locale}`, () => {
      const html = render(empty, locale);
      expect(html).toContain(c.openTitle);
      expect(html).toContain('name="confirmed"');
      expect(html).toContain("Matricia</option>");
      expect(html).not.toContain(c.expenseTitle);
    });
    it(`gives a reader the figures and no form in ${locale}`, () => {
      const html = render({ ...base, canWrite: false }, locale);
      expect(html).toContain(c.readOnly);
      expect(html).toContain("Client Un");
      expect(html).not.toContain("<form");
      expect(html).not.toContain('type="checkbox"');
    });
  }

  it("lets the second person confirm, never the author of the payment", () => {
    const html = render(base);
    const [own, other] = ["NEOXA_JALIL", "ASMA_MATRICIA"].map((code) => html.split(`data-pending="${code}"`)[1]!.split("</li>")[0]!);
    expect(own).toContain(corePotCopy.fr.waitingSecond);
    expect(own).not.toContain('name="proofHash"');
    expect(own).toContain(corePotCopy.fr.cancelSubmit);
    expect(other).toContain('name="proofHash"');
    expect(other).toContain(corePotCopy.fr.confirmSubmit);
  });

  it("sends the displayed instant with a closure and offers to recompute a stale period", () => {
    const html = render(base);
    expect(html).toContain('name="cutoffAt" value="2026-12-26T10:00:00.123456+00:00"');
    expect(html).toMatch(/id="pot-period-start"[^>]*value="2026-12-01"/u);
    expect(html).toContain(corePotCopy.fr.needsRecalculation);
  });

  it("offers no new period when everything is closed up to today", () => {
    const html = render({ ...base, closures: [{ ...base.closures[0]!, periodEnd: "2026-12-26", needsRecalculation: false }] });
    expect(html).toContain(corePotCopy.fr.closedUntilToday);
    expect(html).not.toContain('id="pot-period-start"');
  });

  it("announces the result of the last action", () => {
    expect(render(base, "fr", "EXPENSE_ADDED")).toContain(corePotCopy.fr.results.EXPENSE_ADDED);
    expect(render(base, "fr", "UNKNOWN_CODE")).not.toContain('id="resultat"');
  });
});
