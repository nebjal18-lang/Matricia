import { describe, expect, it } from "vitest";
import { changedPreferences, preferenceRhythm, rhythmFields } from "./preference-rhythm";

const categories = [{ code: "MISSION", label: "Missions", mandatory: false }, { code: "SECURITY", label: "Sécurité", mandatory: true }];
const stored = { category_code: "MISSION", channel: "EMAIL", delivery_mode: "DIGEST", digest_frequency: "WEEKLY", locale: "fr-MA", row_version: 3 } as unknown as Parameters<typeof changedPreferences>[1][number];

describe("preference rhythm", () => {
  it("fusionne mode et fréquence en un seul choix, sans perte", () => {
    expect(preferenceRhythm(undefined)).toBe("IMMEDIATE");
    expect(preferenceRhythm(stored)).toBe("WEEKLY");
    expect(rhythmFields("WEEKLY")).toEqual({ deliveryMode: "DIGEST", digestFrequency: "WEEKLY" });
    expect(rhythmFields("DISABLED")).toEqual({ deliveryMode: "DISABLED", digestFrequency: "" });
  });

  it("n’envoie que les vraies modifications et jamais une catégorie obligatoire", () => {
    const changes = changedPreferences(categories, [stored], { "MISSION:EMAIL": "WEEKLY", "MISSION:IN_APP": "DISABLED", "SECURITY:EMAIL": "DISABLED" });
    expect(changes.map((item) => [item.key, item.rhythm, item.current?.row_version])).toEqual([["MISSION:IN_APP", "DISABLED", undefined]]);
  });
});
