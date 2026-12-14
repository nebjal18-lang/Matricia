import { describe, expect, it } from "vitest";
import { isLaunchFeatureOpen, LAUNCH_FEATURES, openLaunchFeatures } from "./launch-features";

describe("fonctions gelées au lancement", () => {
  it("gèle tout quand le réglage est absent ou vide", () => {
    expect(openLaunchFeatures({}).size).toBe(0);
    expect(openLaunchFeatures({ MATRICIA_OPEN_FEATURES: "   " }).size).toBe(0);
    for (const feature of LAUNCH_FEATURES) expect(isLaunchFeatureOpen(feature, {})).toBe(false);
  });

  it("ouvre tout avec ALL, sans tenir compte de la casse", () => {
    for (const value of ["ALL", "all", " All "]) {
      for (const feature of LAUNCH_FEATURES) expect(isLaunchFeatureOpen(feature, { MATRICIA_OPEN_FEATURES: value })).toBe(true);
    }
  });

  it("n'ouvre que les codes demandés", () => {
    const env = { MATRICIA_OPEN_FEATURES: "credits, favorites" };
    expect(isLaunchFeatureOpen("CREDITS", env)).toBe(true);
    expect(isLaunchFeatureOpen("FAVORITES", env)).toBe(true);
    expect(isLaunchFeatureOpen("REWARDS", env)).toBe(false);
  });

  it("ignore les codes inconnus au lieu d'ouvrir quoi que ce soit", () => {
    expect(openLaunchFeatures({ MATRICIA_OPEN_FEATURES: "BOXES,ROI,true,1" }).size).toBe(0);
  });
});
