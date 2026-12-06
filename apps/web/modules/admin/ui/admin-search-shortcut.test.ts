import { describe, expect, it } from "vitest";
import { isAdminSearchShortcut } from "./admin-search-shortcut";

const base = { key: "k", ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, targetIsEditable: false };

describe("isAdminSearchShortcut", () => {
  it("ouvre la recherche avec Ctrl+K et Cmd+K, même depuis un champ", () => {
    expect(isAdminSearchShortcut({ ...base, ctrlKey: true })).toBe(true);
    expect(isAdminSearchShortcut({ ...base, key: "K", metaKey: true, targetIsEditable: true })).toBe(true);
  });

  it("accepte « / » seulement hors saisie", () => {
    expect(isAdminSearchShortcut({ ...base, key: "/" })).toBe(true);
    expect(isAdminSearchShortcut({ ...base, key: "/", targetIsEditable: true })).toBe(false);
  });

  it("ignore les autres combinaisons", () => {
    expect(isAdminSearchShortcut(base)).toBe(false);
    expect(isAdminSearchShortcut({ ...base, ctrlKey: true, shiftKey: true })).toBe(false);
    expect(isAdminSearchShortcut({ ...base, ctrlKey: true, altKey: true })).toBe(false);
  });
});
