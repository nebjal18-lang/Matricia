import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GlobalError from "./global-error";
import RootNotFound from "./not-found";

describe("pages d'erreur racine", () => {
  it("affiche une 404 bilingue FR et AR avec retour à l'accueil, sans texte anglais", () => {
    const html = renderToStaticMarkup(<RootNotFound />);
    expect(html).toContain("Cette page n’est pas disponible");
    expect(html).toContain("هذه الصفحة غير متاحة");
    expect(html).toContain('href="/fr"');
    expect(html).toContain('href="/ar"');
    expect(html).toContain('dir="rtl"');
    expect(html).not.toMatch(/This page could not be found|Page not found/i);
  });

  it("affiche l'erreur globale bilingue sans détail technique", () => {
    const html = renderToStaticMarkup(<GlobalError error={Object.assign(new Error("secret interne"), { digest: "abc" })} reset={() => undefined} />);
    expect(html).toContain("Un incident est survenu");
    expect(html).toContain("حدث عطل");
    expect(html).not.toContain("secret interne");
    expect(html).not.toContain("abc");
  });
});
