/**
 * Fonctions gelées au lancement. Décision du 2026-12-12 : le client ne voit ni crédits, ni Boxes,
 * ni récompenses, ni favoris tant qu'elles ne sont pas ouvertes. Rien n'est supprimé : le code, les
 * tables et les écrans d'administration restent en place ; seule l'exposition au client est réglée.
 *
 * Le réglage se fait par déploiement avec MATRICIA_OPEN_FEATURES (codes séparés par des virgules,
 * ou ALL pour tout ouvrir). Vide = tout est gelé. Aucun secret : seulement une liste de codes.
 *
 * - CREDITS : portefeuille de crédits, Boxes et avantages liés (exécution, livraisons, remboursements).
 * - REWARDS : récompenses et suivi de parrainage client.
 * - FAVORITES : fournisseurs favoris.
 */
export const LAUNCH_FEATURES = Object.freeze(["CREDITS", "REWARDS", "FAVORITES"] as const);
export type LaunchFeature = (typeof LAUNCH_FEATURES)[number];

export function openLaunchFeatures(env: Record<string, string | undefined> = process.env): ReadonlySet<LaunchFeature> {
  const raw = env.MATRICIA_OPEN_FEATURES?.trim();
  if (!raw) return new Set();
  if (raw.toUpperCase() === "ALL") return new Set(LAUNCH_FEATURES);
  const requested = raw.split(",").map((code) => code.trim().toUpperCase());
  return new Set(LAUNCH_FEATURES.filter((feature) => requested.includes(feature)));
}

export function isLaunchFeatureOpen(feature: LaunchFeature, env: Record<string, string | undefined> = process.env): boolean {
  return openLaunchFeatures(env).has(feature);
}
