import { describe, expect, it } from "vitest";
import { libraryName, publishedLibraryName } from "./library-names";

describe("library names", () => {
  it("shows the published French name as it is", () => {
    expect(publishedLibraryName("Communication, marketing et création", "x", "fr")).toBe("Communication, marketing et création");
  });
  it("keeps a real Arabic name", () => {
    expect(publishedLibraryName("Communication, marketing et création", "مكتبة التواصل", "ar")).toBe("مكتبة التواصل");
  });
  it("replaces a French copy left in the Arabic field", () => {
    expect(publishedLibraryName("Communication, marketing et création", "Communication, marketing et création", "ar")).toBe(libraryName("COM", "ar"));
  });
  it("leaves an unknown library untouched", () => {
    expect(publishedLibraryName("Autre", "Autre", "ar")).toBe("Autre");
  });
});
