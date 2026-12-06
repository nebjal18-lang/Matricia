import type { AdminProviderCreditNote } from "./model";

export type CreditNoteFilter = { q: string; page: number };
export type CreditNotesView = {
  rows: AdminProviderCreditNote[];
  totalsByCurrency: Array<{ currency: string; totalMinor: string; count: number }>;
  total: number;
  page: number;
  pages: number;
};

export const CREDIT_NOTES_PAGE_SIZE = 25;

export function parseCreditNoteFilter(input: { q?: string; page?: string }): CreditNoteFilter {
  return {
    q: (input.q ?? "").trim().slice(0, 120),
    page: Math.max(1, Math.min(10_000, Number.parseInt(input.page ?? "1", 10) || 1)),
  };
}

/** Avoirs sous-traitants : filtre texte, tri du plus récent, totaux exacts en unités mineures (bigint). */
export function buildCreditNotesView(creditNotes: AdminProviderCreditNote[], filter: CreditNoteFilter): CreditNotesView {
  const needle = filter.q.toLocaleLowerCase("fr");
  const matching = creditNotes
    .filter((note) => !needle || [note.number, note.invoiceNumber, note.providerName].some((value) => value.toLocaleLowerCase("fr").includes(needle)))
    .sort((left, right) => right.issuedOn.localeCompare(left.issuedOn) || right.number.localeCompare(left.number));
  const totals = new Map<string, { sum: bigint; count: number }>();
  for (const note of matching) {
    const current = totals.get(note.currency) ?? { sum: 0n, count: 0 };
    totals.set(note.currency, { sum: current.sum + BigInt(note.totalMinor), count: current.count + 1 });
  }
  const pages = Math.max(1, Math.ceil(matching.length / CREDIT_NOTES_PAGE_SIZE));
  const page = Math.min(filter.page, pages);
  return {
    rows: matching.slice((page - 1) * CREDIT_NOTES_PAGE_SIZE, page * CREDIT_NOTES_PAGE_SIZE),
    totalsByCurrency: [...totals.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([currency, value]) => ({ currency, totalMinor: value.sum.toString(), count: value.count })),
    total: matching.length,
    page,
    pages,
  };
}

export function creditNotesHref(locale: string, filter: CreditNoteFilter, page: number) {
  const params = new URLSearchParams();
  if (filter.q) params.set("q", filter.q);
  if (page > 1) params.set("page", String(page));
  const suffix = params.toString();
  return `/${locale}/administration/finance/avoirs${suffix ? `?${suffix}` : ""}`;
}
