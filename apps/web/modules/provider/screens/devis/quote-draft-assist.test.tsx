import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuoteDraftAssist } from "./quote-draft-assist";

describe("QuoteDraftAssist", () => {
  it("offers a non-submitting button and says nothing is sent without the provider", () => {
    const html = renderToStaticMarkup(<QuoteDraftAssist formRef={{ current: null }} description="Audit énergétique du siège social." regionLabel={null} locale="fr" onApplied={() => undefined} />);
    expect(html).toContain("Proposer un texte à partir de la demande");
    expect(html).toContain("Rien n’est envoyé sans vous.");
    expect(html).toMatch(/<button[^>]*type="button"/);
    expect(html).not.toMatch(/type="submit"/);
  });

  it("stays hidden when the request has no usable text", () => {
    expect(renderToStaticMarkup(<QuoteDraftAssist formRef={{ current: null }} description="" regionLabel={null} locale="ar" onApplied={() => undefined} />)).toBe("");
  });
});
