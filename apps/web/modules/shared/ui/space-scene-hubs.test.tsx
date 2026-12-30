import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";

describe("Version A scene hero on identity hubs", () => {
  it("donne le même en-tête aux quatre accueils et aucun héros photo aux pages de travail", async () => {
    const read = (path: string) => readFile(new URL(path, import.meta.url), "utf8");
    const homes = await Promise.all([
      read("../../client/screens/home/home-overview.tsx"),
      read("../../provider/screens/home/home-board.tsx"),
      read("../../franchise/screens/home/dashboard-board.tsx"),
      read("../../admin/screens/command-center/home-overview.tsx"),
    ]);
    for (const source of homes) expect(source).toContain("@/modules/shared/ui/home/home-parts");
    // Working pages share the standard header so every space reads the same way.
    const standard = await Promise.all([
      read("../../../app/[locale]/administration/providers/[organizationId]/identite/page.tsx"),
      read("../../../app/[locale]/administration/conformite-clients/[caseId]/identite/page.tsx"),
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
    // The admin space follows the same rule since 2026-12-29: one header on every page.
    expect(admin).not.toContain("SpaceSceneHero");
    expect(client).toContain("sceneHero");
    expect(client).toContain("SpaceSceneHero");
    expect(client).toContain("/scenes/arch-city.png");
  });
});
