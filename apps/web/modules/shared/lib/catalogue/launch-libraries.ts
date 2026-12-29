/**
 * Bibliothèques ouvertes au lancement, sur le site public comme dans l’espace connecté (catalogue,
 * choix des services du prestataire). Décision du 2026-12-12 (D-12) : ACC, COM et IT.
 * La valeur se règle par déploiement avec MATRICIA_PUBLIC_LIBRARIES (codes séparés par des virgules,
 * ou ALL pour tout ouvrir). Aucun secret : seule une liste de codes de bibliothèques.
 * Les autres bibliothèques restent des référentiels internes, jamais proposés aux clients ni aux prestataires.
 * Administration et franchises voient toujours tout : ce réglage ne filtre que les listes proposées en choix.
 */
export const DEFAULT_PUBLIC_LIBRARY_CODES = Object.freeze(["ACC", "COM", "IT"] as const);

const KNOWN_LIBRARY_CODES = new Set(["IT", "COM", "ACC", "LEGAL", "HR", "INS", "LOG", "BTP", "QHSE", "SALES"]);

/**
 * Renvoie les codes ouverts, ou null quand toutes les bibliothèques sont ouvertes.
 * Sans argument, le réglage est lu en toutes lettres : next.config.ts le recopie alors dans le code du
 * navigateur, qui propose ainsi la même liste que le serveur. Il est figé à la construction.
 */
export function publicLibraryCodes(env?: Record<string, string | undefined>): ReadonlySet<string> | null {
  const raw = (env ? env.MATRICIA_PUBLIC_LIBRARIES : process.env.MATRICIA_PUBLIC_LIBRARIES)?.trim();
  if (!raw) return new Set(DEFAULT_PUBLIC_LIBRARY_CODES);
  if (raw.toUpperCase() === "ALL") return null;
  const codes = raw
    .split(",")
    .map((code) => code.trim().toUpperCase())
    .filter((code) => KNOWN_LIBRARY_CODES.has(code));
  return codes.length > 0 ? new Set(codes) : new Set(DEFAULT_PUBLIC_LIBRARY_CODES);
}

export function isPublicLibraryOpen(code: string, env?: Record<string, string | undefined>): boolean {
  const open = publicLibraryCodes(env);
  return open === null || open.has(code.toUpperCase());
}
