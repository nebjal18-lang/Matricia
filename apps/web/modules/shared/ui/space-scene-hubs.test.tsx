import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";

describe("Version A scene hero on identity hubs", () => {
  it("garde SpaceSceneHero branché sur la fiche org admin", async () => {
    const hero = await readFile(new URL("../../admin/screens/spaces/organization-fiche-hero.tsx", import.meta.url), "utf8");
    expect(hero).toContain("SpaceSceneHero");
    expect(hero).toContain("admin-org-hero");
    expect(hero).toContain("/scenes/arch-city.png");
  });

  it("réserve le héros photo aux pages d’accueil et aux fiches identité", async () => {
    const read = (path: string) => readFile(new URL(path, import.meta.url), "utf8");
    const withHero = await Promise.all([
      read("../../../app/[locale]/franchise/accueil/page.tsx"),
      read("../../client/screens/dashboard.tsx"),
      read("../../../app/[locale]/administration/providers/[organizationId]/identite/page.tsx"),
      read("../../../app/[locale]/administration/conformite-clients/[caseId]/identite/page.tsx"),
    ]);
    for (const source of withHero) expect(source).toMatch(/sceneHero|SpaceSceneHero/);
    expect(withHero[1]).toContain("client-home-scene-hero");
    // Working pages share the standard header so every space reads the same way.
    const standard = await Promise.all([
      read("../../../app/[locale]/organisation/page.tsx"),
      read("../../../app/[locale]/client/demandes/page.tsx"),
      read("../../../app/[locale]/sous-traitant/identite/page.tsx"),
      read("../../../app/[locale]/sous-traitant/missions/page.tsx"),
      read("../../../app/[locale]/sous-traitant/devis/page.tsx"),
      read("../../../app/[locale]/franchise/perimetre/page.tsx"),
      read("../../../app/[locale]/franchise/finance/page.tsx"),
    ]);
    for (const source of standard) expect(source).not.toMatch(/sceneHero/);
  });

  it("expose sceneHero dans les shells partagés", async () => {
    const client = await readFile(new URL("../../client/ui/client-app-shell.tsx", import.meta.url), "utf8");
    const provider = await readFile(new URL("../../provider/ui/provider-app-shell.tsx", import.meta.url), "utf8");
    const franchise = await readFile(new URL("../../franchise/ui/franchise-app-shell.tsx", import.meta.url), "utf8");
    const admin = await readFile(new URL("../../admin/ui/admin-app-shell.tsx", import.meta.url), "utf8");
    // The provider space uses a single header template without scene hero
    // (PROVIDER_SPACE_CONTENT_ANALYSIS_2026-12-04, priority 13).
    expect(provider).not.toContain("SpaceSceneHero");
    // Franchise space uses one header template on every page (franchise content analysis 2026-12-04, priority 6).
    expect(franchise).not.toContain("SpaceSceneHero");
    expect(franchise).toContain("franchise-mast");
    for (const shell of [client, admin]) {
      expect(shell).toContain("sceneHero");
      expect(shell).toContain("SpaceSceneHero");
      expect(shell).toContain("/scenes/arch-city.png");
    }
  });
});
