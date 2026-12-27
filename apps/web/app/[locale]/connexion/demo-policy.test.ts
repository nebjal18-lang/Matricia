import { describe, expect, it } from "vitest";
import { demoPersonaEmail, isDemoPersonaAllowed, isDemoPersonaAvailable, isPublicDemoAccessEnabled } from "./demo-policy";

describe("public demo access", () => {
  it("exige deux indicateurs explicites pour la production", () => {
    expect(isPublicDemoAccessEnabled({ VERCEL_ENV: "production", MATRICIA_DEMO_ACCESS_ENABLED: "true", APP_ENV: "production" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ VERCEL_ENV: "production", MATRICIA_DEMO_ACCESS_ENABLED: "true", APP_ENV: "development" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ MATRICIA_DEMO_ACCESS_ENABLED: "true", APP_ENV: "production" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ VERCEL_ENV: "production", APP_ENV: "production" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ VERCEL_ENV: "production", APP_ENV: "production", MATRICIA_DEMO_ACCESS_ENABLED: "true", MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED: "true" })).toBe(true);
    expect(isPublicDemoAccessEnabled({ VERCEL_ENV: "production", APP_ENV: "development", MATRICIA_DEMO_ACCESS_ENABLED: "true", MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED: "true" })).toBe(true);
    expect(isPublicDemoAccessEnabled({ APP_ENV: "production", MATRICIA_DEMO_ACCESS_ENABLED: "true", MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED: "true" })).toBe(true);
  });

  it("n’autorise preview/local que si le flag est actif et APP_ENV non-prod explicite", () => {
    expect(isPublicDemoAccessEnabled({ VERCEL_ENV: "preview", APP_ENV: "production" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ VERCEL_ENV: "preview", MATRICIA_DEMO_ACCESS_ENABLED: "true", APP_ENV: "production" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ VERCEL_ENV: "preview", MATRICIA_DEMO_ACCESS_ENABLED: "true" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ VERCEL_ENV: "preview", MATRICIA_DEMO_ACCESS_ENABLED: "true", APP_ENV: "staging" })).toBe(true);
    expect(isPublicDemoAccessEnabled({ MATRICIA_DEMO_ACCESS_ENABLED: "true", APP_ENV: "development" })).toBe(true);
    expect(isPublicDemoAccessEnabled({ MATRICIA_DEMO_ACCESS_ENABLED: "true", APP_ENV: "test" })).toBe(true);
    expect(isPublicDemoAccessEnabled({})).toBe(false);
  });

  it("s'active seul sur le serveur local relié à une base locale, jamais en production ni en preview", () => {
    const local = { NODE_ENV: "development", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" };
    expect(isPublicDemoAccessEnabled(local)).toBe(true);
    expect(isDemoPersonaAllowed("admin", local)).toBe(true);
    expect(isPublicDemoAccessEnabled({ NODE_ENV: "development", SUPABASE_URL: "http://localhost:54321" })).toBe(true);
    expect(isPublicDemoAccessEnabled({ ...local, VERCEL_ENV: "development" })).toBe(true);
    expect(isPublicDemoAccessEnabled({ ...local, MATRICIA_DEMO_ACCESS_ENABLED: "false" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ ...local, APP_ENV: "production" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ ...local, VERCEL_ENV: "production" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ ...local, VERCEL_ENV: "preview" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ ...local, NODE_ENV: "production" })).toBe(false);
  });

  it("n'ouvre pas sans réglage explicite quand la base est distante ou inconnue", () => {
    const dev = { NODE_ENV: "development" };
    expect(isPublicDemoAccessEnabled(dev)).toBe(false);
    expect(isPublicDemoAccessEnabled({ ...dev, NEXT_PUBLIC_SUPABASE_URL: "https://projet.supabase.co" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ ...dev, NEXT_PUBLIC_SUPABASE_URL: "https://localhost.exemple.com" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ ...dev, NEXT_PUBLIC_SUPABASE_URL: "https://projet.supabase.co", SUPABASE_URL: "http://127.0.0.1:54321" })).toBe(false);
    expect(isPublicDemoAccessEnabled({ ...dev, NEXT_PUBLIC_SUPABASE_URL: "https://projet.supabase.co", APP_ENV: "development", MATRICIA_DEMO_ACCESS_ENABLED: "true" })).toBe(true);
  });

  it("n'ouvre jamais la session admin sans mot de passe en production", () => {
    const productionOptIn = { VERCEL_ENV: "production", APP_ENV: "production", MATRICIA_DEMO_ACCESS_ENABLED: "true", MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED: "true" };
    expect(isDemoPersonaAllowed("admin", productionOptIn)).toBe(false);
    expect(isDemoPersonaAllowed("admin", { ...productionOptIn, APP_ENV: "development" })).toBe(false);
    expect(isDemoPersonaAllowed("admin", { ...productionOptIn, VERCEL_ENV: "preview", APP_ENV: "production" })).toBe(false);
    expect(isDemoPersonaAvailable("admin", productionOptIn)).toBe(false);
    for (const persona of ["client", "provider", "franchise"] as const) expect(isDemoPersonaAllowed(persona, productionOptIn)).toBe(true);
  });

  it("garde le persona admin hors production quand la démonstration est activée", () => {
    const staging = { MATRICIA_DEMO_ACCESS_ENABLED: "true", APP_ENV: "staging" };
    expect(isDemoPersonaAllowed("admin", staging)).toBe(true);
    expect(isDemoPersonaAllowed("admin", { APP_ENV: "staging" })).toBe(false);
    expect(isDemoPersonaAvailable("admin", {})).toBe(true);
  });

  it("utilise le courriel de démonstration prévu pour chaque rôle", () => {
    expect(demoPersonaEmail("client", {})).toBe("demo.client@matricia.test");
    expect(demoPersonaEmail("provider", {})).toBe("demo.prestataire@matricia.test");
    expect(demoPersonaEmail("franchise", { MATRICIA_DEMO_FRANCHISE_EMAIL: " franchise@example.test " })).toBe("franchise@example.test");
  });
});
