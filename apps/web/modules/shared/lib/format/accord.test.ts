import { describe, expect, it } from "vitest";
import { accord } from "./accord";

describe("accord", () => {
  it.each([
    ["0 client(s) vérifié(s)", "0 client vérifié"],
    ["1 client(s) vérifié(s)", "1 client vérifié"],
    ["3 client(s) vérifié(s)", "3 clients vérifiés"],
    ["1 client(s), 64 sous-traitant(s).", "1 client, 64 sous-traitants."],
    ["1 250 ligne(s)", "1 250 lignes"],
    ["Preuve(s) de paiement", "Preuve(s) de paiement"],
    ["Aucun compte relié.", "Aucun compte relié."],
  ])("writes %s as %s", (text, expected) => expect(accord(text)).toBe(expected));
});
