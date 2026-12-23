import { afterEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { canApplyAdminDemo } from "./demo-overlay";
import { canApplyAdminDemoHubs } from "./demo-hubs";
import { canApplyAdminDemoNetworkInvitations } from "./demo-network-invitations";
import { isDemoWholesaleEnabled } from "../wholesale/demo-network";

// Plan 1.8 : aucun chemin démo dans les écrans d'administration en production. Toutes les surcouches de démonstration
// de l'administration passent par la même porte (isDemoAccessEnabled), fermée sans réglage explicite et, en production,
// sans le second réglage MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED.
const gates = { canApplyAdminDemo, canApplyAdminDemoHubs, canApplyAdminDemoNetworkInvitations, isDemoWholesaleEnabled };
const demoKeys = ["APP_ENV", "VERCEL_ENV", "MATRICIA_DEMO_ACCESS_ENABLED", "MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED"] as const;
function setEnv(values: Partial<Record<(typeof demoKeys)[number], string>>) {
  for (const key of demoKeys) vi.stubEnv(key, values[key] ?? "");
}
const allClosed = () => Object.values(gates).map((gate) => gate());

afterEach(() => vi.unstubAllEnvs());

describe("portes de démonstration de l'administration", () => {
  it("fermées quand aucun réglage de démonstration n'est posé", () => {
    setEnv({});
    expect(allClosed()).toEqual([false, false, false, false]);
  });

  it("fermées en production avec le seul premier réglage, que la production soit désignée par APP_ENV ou VERCEL_ENV", () => {
    setEnv({ APP_ENV: "production", MATRICIA_DEMO_ACCESS_ENABLED: "true" });
    expect(allClosed()).toEqual([false, false, false, false]);
    setEnv({ VERCEL_ENV: "production", MATRICIA_DEMO_ACCESS_ENABLED: "true" });
    expect(allClosed()).toEqual([false, false, false, false]);
    setEnv({ APP_ENV: "production", VERCEL_ENV: "production", MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED: "true" });
    expect(allClosed()).toEqual([false, false, false, false]);
  });

  it("fermées quand l'environnement n'est pas nommé, même avec le réglage posé", () => {
    setEnv({ MATRICIA_DEMO_ACCESS_ENABLED: "true" });
    expect(allClosed()).toEqual([false, false, false, false]);
  });

  it("ouvertes seulement en développement, recette ou test avec le réglage, ou en production avec les deux réglages", () => {
    setEnv({ APP_ENV: "development", MATRICIA_DEMO_ACCESS_ENABLED: "true" });
    expect(allClosed()).toEqual([true, true, true, true]);
    setEnv({ APP_ENV: "production", MATRICIA_DEMO_ACCESS_ENABLED: "true", MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED: "true" });
    expect(allClosed()).toEqual([true, true, true, true]);
  });

  it("chaque module de lignes de démonstration de l'administration appelle la porte commune", () => {
    const directory = path.join(__dirname);
    const wholesale = path.join(__dirname, "..", "wholesale");
    const files = [...readdirSync(directory).map((name) => path.join(directory, name)), ...readdirSync(wholesale).map((name) => path.join(wholesale, name))]
      // demo-visibility ne contient que le nom du paramètre d'adresse et des préfixes de libellés : aucune ligne de démonstration.
      .filter((file) => /demo-[a-z-]+\.ts$/u.test(file) && !file.endsWith(".test.ts") && !file.endsWith("demo-visibility.ts"));
    expect(files.length).toBeGreaterThan(8);
    const withoutGate = files.filter((file) => !/isDemoClientHomeEnabled|isDemoAccessEnabled|isDemoWholesaleEnabled|canApplyAdminDemo/u.test(readFileSync(file, "utf8")));
    // Un module sans porte propre ne doit être importé directement par aucun écran ni aucune route.
    const root = path.join(__dirname, "..", "..", "..", "..");
    const consumers: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { if (entry.name !== "node_modules" && entry.name !== ".next") walk(full); continue; }
        if (!/\.(ts|tsx)$/u.test(entry.name) || /\.test\./u.test(entry.name)) continue;
        const source = readFileSync(full, "utf8");
        for (const bare of withoutGate) {
          const name = path.basename(bare, ".ts");
          if ((source.includes(`/${name}"`) || source.includes(`/${name}'`)) && !/demo-/u.test(path.basename(full))) consumers.push(`${path.relative(root, full)} -> ${name}`);
        }
      }
    };
    walk(path.join(root, "modules", "admin"));
    walk(path.join(root, "app"));
    expect(consumers).toEqual([]);
  });
});
