import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GlobalError from "./global-error";
import RootNotFound, { metadata as rootNotFoundMetadata } from "./not-found";

describe("pages d'erreur racine", () => {
  it("affiche une 404 bilingue FR et AR avec retour à l'accueil, sans texte anglais", () => {
    const html = renderToStaticMarkup(<RootNotFound />);
    expect(html).toContain("Page introuvable");
    expect(html).toContain("الصفحة غير موجودة");
    expect(html).toContain('href="/fr"');
    expect(html).toContain('href="/ar"');
    expect(html).toContain('dir="rtl"');
    expect(html).not.toMatch(/This page could not be found|Page not found/i);
  });
  it("donne un titre d'onglet dans les deux langues à la 404 racine", () => {
    expect(rootNotFoundMetadata.title).toEqual({ absolute: "Page introuvable · الصفحة غير موجودة | Matricia" });
  });
  it("donne un titre d'onglet dans les deux langues à l'erreur globale", () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error("x")} reset={() => undefined} />);
    expect(html).toContain("<title>Incident · حدث عطل | Matricia</title>");
  });
  it("affiche l'erreur globale bilingue sans détail technique", () => {
    const html = renderToStaticMarkup(<GlobalError error={Object.assign(new Error("secret interne"), { digest: "abc" })} reset={() => undefined} />);
    expect(html).toContain("Un incident est survenu");
    expect(html).toContain("حدث عطل");
    expect(html).not.toContain("secret interne");
    expect(html).not.toContain("abc");
  });
});
