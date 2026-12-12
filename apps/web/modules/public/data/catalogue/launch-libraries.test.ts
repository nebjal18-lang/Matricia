import { describe, expect, it } from "vitest";
import { DEFAULT_PUBLIC_LIBRARY_CODES, isPublicLibraryOpen, publicLibraryCodes } from "./launch-libraries";

describe("bibliothèques ouvertes au public", () => {
  it("ouvre ACC, COM et IT par défaut", () => {
    expect([...(publicLibraryCodes({}) ?? [])].sort()).toEqual([...DEFAULT_PUBLIC_LIBRARY_CODES].sort());
    expect(isPublicLibraryOpen("IT", {})).toBe(true);
    expect(isPublicLibraryOpen("acc", {})).toBe(true);
    expect(isPublicLibraryOpen("LEGAL", {})).toBe(false);
  });

  it("suit MATRICIA_PUBLIC_LIBRARIES et ignore les codes inconnus", () => {
    expect([...(publicLibraryCodes({ MATRICIA_PUBLIC_LIBRARIES: "it, hr ,XXX" }) ?? [])].sort()).toEqual(["HR", "IT"]);
    expect(isPublicLibraryOpen("HR", { MATRICIA_PUBLIC_LIBRARIES: "IT,HR" })).toBe(true);
    expect(isPublicLibraryOpen("COM", { MATRICIA_PUBLIC_LIBRARIES: "IT,HR" })).toBe(false);
  });

  it("retombe sur le lancement si la valeur ne contient aucun code valide, et ALL ouvre tout", () => {
    expect([...(publicLibraryCodes({ MATRICIA_PUBLIC_LIBRARIES: "XXX,YYY" }) ?? [])].sort()).toEqual(["ACC", "COM", "IT"]);
    expect(publicLibraryCodes({ MATRICIA_PUBLIC_LIBRARIES: "all" })).toBeNull();
    expect(isPublicLibraryOpen("BTP", { MATRICIA_PUBLIC_LIBRARIES: "ALL" })).toBe(true);
  });
});
