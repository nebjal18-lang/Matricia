import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PrivacyExportDownload, privacyExportRefusal } from "./export-download";

describe("privacy export download", () => {
  it.each(["fr", "ar"] as const)("stays on the page: a button, never a link to the raw answer, in %s", (locale) => {
    const html = renderToStaticMarkup(<PrivacyExportDownload locale={locale} requestId="b2580000-0000-4000-8000-000000000001" />);
    expect(html).toContain('type="button"');
    expect(html).not.toContain("href=");
    expect(html).not.toContain("/api/admin/privacy");
  });

  it("explains each refusal in words and never shows a code", () => {
    for (const locale of ["fr", "ar"] as const) for (const code of ["UNAUTHENTICATED", "FORBIDDEN", "BOUNDED_EXPORT_UNAVAILABLE", "EXPORT_UNAVAILABLE", null]) {
      const text = privacyExportRefusal(code, locale);
      expect(text.length).toBeGreaterThan(20);
      expect(text).not.toMatch(/[A-Z]{3,}_/u);
    }
    expect(privacyExportRefusal("FORBIDDEN", "fr")).toContain("double authentification");
  });
});
