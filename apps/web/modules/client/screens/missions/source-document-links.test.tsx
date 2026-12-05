import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SourceDocumentLinks } from "./source-document-links";

const id = "11111111-1111-4111-8111-111111111111";
const versionId = "22222222-2222-4222-8222-222222222222";

describe("SourceDocumentLinks", () => {
  it("offers both language PDFs when availability is known or unknown", () => {
    for (const available of [true, undefined]) {
      const html = renderToStaticMarkup(<SourceDocumentLinks kind="contract" id={id} versionId={versionId} available={available} locale="fr" />);
      expect(html).toContain(`/api/signatures/contracts/${id}/documents?locale=fr&amp;contractVersionId=${versionId}`);
      expect(html).toContain("locale=ar");
    }
  });

  it("explains instead of linking when the canonical source does not exist yet", () => {
    const fr = renderToStaticMarkup(<SourceDocumentLinks kind="contract" id={id} versionId={versionId} available={false} locale="fr" />);
    expect(fr).not.toContain("/api/signatures");
    expect(fr).toContain("en cours d’établissement");
    const ar = renderToStaticMarkup(<SourceDocumentLinks kind="contract" id={id} versionId={versionId} available={false} locale="ar" />);
    expect(ar).toContain("قيد الإعداد");
  });
});
