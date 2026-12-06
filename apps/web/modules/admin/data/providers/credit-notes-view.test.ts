import { describe, expect, it } from "vitest";
import type { AdminProviderCreditNote } from "./model";
import { CREDIT_NOTES_PAGE_SIZE, buildCreditNotesView, creditNotesHref, parseCreditNoteFilter } from "./credit-notes-view";

const note = (n: number, overrides: Partial<AdminProviderCreditNote> = {}): AdminProviderCreditNote => ({
  id: `id-${n}`,
  providerOrganizationId: "org",
  providerName: "Atlas Services",
  invoiceId: `inv-${n}`,
  invoiceNumber: `F-${n}`,
  number: `AV-${String(n).padStart(3, "0")}`,
  currency: "MAD",
  totalMinor: "1000",
  issuedOn: `2026-11-${String((n % 28) + 1).padStart(2, "0")}`,
  ...overrides,
});

describe("buildCreditNotesView", () => {
  it("trie du plus récent et totalise en unités mineures exactes par devise", () => {
    const view = buildCreditNotesView(
      [note(1, { totalMinor: "9007199254740993" }), note(2, { totalMinor: "7" }), note(3, { currency: "EUR", totalMinor: "50" })],
      parseCreditNoteFilter({}),
    );
    expect(view.rows.map((row) => row.id)).toEqual(["id-3", "id-2", "id-1"]);
    expect(view.totalsByCurrency).toEqual([
      { currency: "EUR", totalMinor: "50", count: 1 },
      { currency: "MAD", totalMinor: "9007199254741000", count: 2 },
    ]);
  });

  it("filtre par numéro d’avoir, de facture ou sous-traitant", () => {
    const notes = [note(1), note(2, { providerName: "Rif Conseil" }), note(3, { invoiceNumber: "F-SPECIAL" })];
    expect(buildCreditNotesView(notes, parseCreditNoteFilter({ q: "rif" })).rows.map((row) => row.id)).toEqual(["id-2"]);
    expect(buildCreditNotesView(notes, parseCreditNoteFilter({ q: "special" })).rows.map((row) => row.id)).toEqual(["id-3"]);
    expect(buildCreditNotesView(notes, parseCreditNoteFilter({ q: "AV-001" })).total).toBe(1);
  });

  it("pagine et borne la page demandée", () => {
    const notes = Array.from({ length: CREDIT_NOTES_PAGE_SIZE + 3 }, (_, index) => note(index));
    const view = buildCreditNotesView(notes, parseCreditNoteFilter({ page: "99" }));
    expect(view.pages).toBe(2);
    expect(view.page).toBe(2);
    expect(view.rows).toHaveLength(3);
  });
});

describe("creditNotesHref", () => {
  it("conserve la recherche et omet la page 1", () => {
    expect(creditNotesHref("fr", { q: "rif", page: 1 }, 1)).toBe("/fr/administration/finance/avoirs?q=rif");
    expect(creditNotesHref("ar", { q: "", page: 1 }, 2)).toBe("/ar/administration/finance/avoirs?page=2");
  });
});
