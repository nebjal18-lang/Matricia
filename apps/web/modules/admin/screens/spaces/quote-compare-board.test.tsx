import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it } from "vitest";
import { groupQuotesByRequest,lowestOfferId,QuoteCompareBoard } from "./quote-compare-board";

const quote = (id: string, requestId: string, totalMinor: string, extra: { status?: string; currency?: string; lines?: string } = {}) => ({
  id,
  href: `/fr/administration/devis/${id}`,
  title: id,
  status: extra.status ?? "SUBMITTED",
  cells: [id, "Besoin", `Prestataire ${id}`, "1", extra.lines ?? "3", "100", "20", `${totalMinor} MAD`, "31/12/2026", "Conforme", "SUBMITTED"],
  extras: { requestId, requestTitle: `Besoin ${requestId}`, clientName: `Client ${requestId}`, totalMinor, currency: extra.currency ?? "MAD" },
});

describe("quote comparison", () => {
  it("only compares offers of the same request", () => {
    const groups = groupQuotesByRequest([quote("a", "r1", "120000"), quote("b", "r2", "90000"), quote("c", "r1", "110000"), quote("d", "r3", "1")]);
    expect(groups.map((group) => [group.requestId, group.offers.map((row) => row.id)])).toEqual([["r1", ["a", "c"]]]);
  });

  it("names the lowest open offer exactly, and nothing when it cannot be told", () => {
    expect(lowestOfferId([quote("a", "r1", "9007199254740993"), quote("b", "r1", "9007199254740992")])).toBe("b");
    expect(lowestOfferId([quote("a", "r1", "100"), quote("b", "r1", "50", { status: "REJECTED" }), quote("c", "r1", "200")])).toBe("a");
    expect(lowestOfferId([quote("a", "r1", "100"), quote("b", "r1", "50", { currency: "EUR" })])).toBeNull();
    expect(lowestOfferId([quote("a", "r1", "100"), quote("b", "r1", "100")])).toBeNull();
  });

  it("warns when the offers do not carry the same number of lines and keeps the admin out of the client space", () => {
    const html = renderToStaticMarkup(<QuoteCompareBoard locale="fr" query="" rows={[quote("a", "r1", "120000"), quote("c", "r1", "110000", { lines: "5" })]} />);
    expect(html).toContain("n’ont pas le même nombre de lignes");
    expect(html).toContain("Prix le plus bas");
    expect(html).toContain("/fr/administration/demandes/r1");
    expect(html).not.toContain("/fr/client/");
  });

  it("says what is missing when no request has two offers", () => {
    const html = renderToStaticMarkup(<QuoteCompareBoard locale="ar" query="" rows={[quote("a", "r1", "1")]} />);
    expect(html).toContain("لا يوجد طلب تلقى عرضين بعد.");
    expect(html).toContain("/ar/administration/demandes");
  });
});
