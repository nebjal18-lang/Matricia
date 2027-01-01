import { describe,expect,it } from "vitest";
import { headline } from "./headline";

describe("headline", () => {
  it("keeps a short text whole", () => {
    expect(headline("Audit du site")).toEqual({ title: "Audit du site", cut: false });
    expect(headline(null)).toEqual({ title: "", cut: false });
  });
  it("keeps the first line and says the rest is missing", () => {
    expect(headline("Audit du site\nAvec un rapport")).toEqual({ title: "Audit du site", cut: true });
  });
  it("cuts a long line at a word, never in the middle", () => {
    expect(headline("Refonte complète du parcours de commande, avec paiement", 42)).toEqual({ title: "Refonte complète du parcours de commande…", cut: true });
  });
});
