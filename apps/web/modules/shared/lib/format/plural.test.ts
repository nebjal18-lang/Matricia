import { describe, expect, it } from "vitest";
import { plural } from "./plural";
import { formatCivilDay, formatCivilMonth, humanizeIsoDatesInText } from "./display";

const fr = { one: "{n} relance en retard", other: "{n} relances en retard" };
const ar = { one: "متابعة واحدة متأخرة", two: "متابعتان متأخرتان", few: "{n} متابعات متأخرة", other: "{n} متابعة متأخرة" };

describe("plural", () => {
  it.each([[0, "0 relance en retard"], [1, "1 relance en retard"], [2, "2 relances en retard"], [42, "42 relances en retard"]])("accorde en français (%i)", (n, out) => {
    expect(plural(n, "fr", fr, ar)).toBe(out);
  });
  it.each([[1, "متابعة واحدة متأخرة"], [2, "متابعتان متأخرتان"], [3, "3 متابعات متأخرة"], [11, "11 متابعة متأخرة"], [0, "0 متابعة متأخرة"]])("suit les catégories arabes (%i)", (n, out) => {
    expect(plural(n, "ar", fr, ar)).toBe(out);
  });
  it("n’écrit jamais « (s) »", () => {
    for (const n of [0, 1, 2, 5, 100]) expect(plural(n, "fr", fr, ar)).not.toContain("(s)");
  });
});

describe("dates civiles", () => {
  it("formate mois et jours sans décalage de fuseau", () => {
    expect(formatCivilMonth("2026-08", "fr")).toBe("août 2026");
    expect(formatCivilMonth("2026-08", "ar")).toBe("غشت 2026");
    expect(formatCivilDay("2026-12-31", "fr")).toBe("31 déc. 2026");
    expect(formatCivilDay("2026-01-01", "ar")).toBe("1 يناير 2026");
    expect(formatCivilMonth("2026-13", "fr")).toBe("2026-13");
  });
  it("humanise les dates incrustées dans un libellé serveur", () => {
    expect(humanizeIsoDatesInText("Score sous le seuil sur la période 2026-08.", "fr")).toBe("Score sous le seuil sur la période août 2026.");
    expect(humanizeIsoDatesInText("2026-08-01 – 2026-08-31", "fr")).toBe("1 août 2026 – 31 août 2026");
    expect(humanizeIsoDatesInText("Relancé le 2026-11-22T10:00:00Z", "fr")).toBe("Relancé le 22 nov. 2026, 10:00");
    expect(humanizeIsoDatesInText("Réf. COM-2026 sans date", "fr")).toBe("Réf. COM-2026 sans date");
  });
});
