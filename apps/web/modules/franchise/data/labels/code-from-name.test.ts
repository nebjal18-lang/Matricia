import { describe,expect,it } from "vitest";
import { codeFromName } from "./code-from-name";

describe("codeFromName", () => {
  it("follows a French name", () => {
    expect(codeFromName("Sécurité réseau")).toBe("SECURITE_RESEAU");
    expect(codeFromName("2 études d’impact")).toBe("ETUDES_D_IMPACT");
  });
  it("falls back when nothing can be kept", () => {
    expect(codeFromName("فئة", "CAT_NEW")).toBe("CAT_NEW");
    expect(codeFromName("")).toBe("");
  });
  it("always gives a code the server accepts", () => {
    for (const name of ["A b", "É-commerce & vente", "x".repeat(200)]) expect(codeFromName(name)).toMatch(/^[A-Z][A-Z0-9_-]{1,79}$/u);
  });
});
