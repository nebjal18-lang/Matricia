import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Audit D1 et D3 : une seule identité visuelle publique. L'accueil, l'en-tête partagé et le diagnostic
// utilisent la même police sans empattement (latin et arabe) et le même bleu d'action.
const home = readFileSync(path.join(import.meta.dirname, "home-premium-shell.module.css"), "utf8");
const shared = readFileSync(path.join(import.meta.dirname, "../../../../app/[locale]/(public)/experience.css"), "utf8");

describe("cohérence visuelle des pages publiques", () => {
  it("n'utilise aucune police à empattement ni cursive sur l'accueil", () => {
    expect(home).not.toMatch(/Iowan|Palatino|Georgia|Book Antiqua|Segoe Script/i);
    expect(home).not.toMatch(/font-family:[^;]*\b(serif|cursive)\b/i);
    expect(home).toMatch(/--display:\s*var\(--mat-font-sans\)/);
  });

  it("garde le bleu d'action du design partagé pour l'action principale de l'accueil", () => {
    const block = home.match(/\.primaryAction,\s*\.finalPrimary\s*\{[^}]*background:[^}]*\}/);
    expect(block?.[0]).toContain("var(--mat-blue)");
    expect(block?.[0]).not.toMatch(/coral|b8373e/i);
  });

  it("ne redéfinit pas le bouton de compte de l'en-tête avec le corail ou un dégradé, sauf variante explicite", () => {
    const rules = [...shared.matchAll(/([^{}]*\.premium-nav-action[^{}]*)\{([^}]*)\}/g)];
    expect(rules.length).toBeGreaterThan(0);
    for (const [, selector, body] of rules) {
      if (/is-coral/.test(selector ?? "")) continue;
      expect(body, selector).not.toMatch(/coral|gradient/i);
    }
  });
});
