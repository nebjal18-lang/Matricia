import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Fonctions gelées au lancement (MATRICIA_OPEN_FEATURES vide) : chaque route répond 404 avant tout accès
 * aux données. Le garde est placé avant la résolution de l'espace client, donc aucun mock de données n'est
 * nécessaire : si le garde disparaît, la page tente de lire l'espace et le test échoue.
 */
const FROZEN_ROUTES = [
  ["credits", () => import("./credits/page")],
  ["boxes", () => import("./boxes/page")],
  ["boxes/configuration", () => import("./boxes/configuration/page")],
  ["boxes/mon-enveloppe", () => import("./boxes/mon-enveloppe/page")],
  ["avantages/execution", () => import("./avantages/execution/page")],
  ["avantages/livraisons", () => import("./avantages/livraisons/page")],
  ["avantages/remboursements", () => import("./avantages/remboursements/page")],
  ["recompenses", () => import("./recompenses/page")],
  ["favoris", () => import("./favoris/page")],
] as const;

async function render(load: () => Promise<{ default: (props: never) => Promise<unknown> }>, locale: string) {
  const page = (await load()).default;
  return (page as (props: unknown) => Promise<unknown>)({ params: Promise.resolve({ locale }), searchParams: Promise.resolve({}) });
}

describe("routes client gelées au lancement", () => {
  afterEach(() => vi.unstubAllEnvs());

  // Premier import à froid de pages lourdes : délai large pour éviter un faux échec en suite complète.
  it.each(FROZEN_ROUTES)("%s répond 404 tant que la fonction est gelée (fr et ar)", async (_name, load) => {
    vi.stubEnv("MATRICIA_OPEN_FEATURES", "");
    for (const locale of ["fr", "ar"]) {
      await expect(render(load as never, locale)).rejects.toMatchObject({ digest: expect.stringContaining("404") });
    }
  }, 60_000);

  it("ne confond pas les familles : ouvrir CREDITS laisse récompenses et favoris gelés", async () => {
    vi.stubEnv("MATRICIA_OPEN_FEATURES", "CREDITS");
    for (const load of [() => import("./recompenses/page"), () => import("./favoris/page")]) {
      await expect(render(load as never, "fr")).rejects.toMatchObject({ digest: expect.stringContaining("404") });
    }
  });
});
