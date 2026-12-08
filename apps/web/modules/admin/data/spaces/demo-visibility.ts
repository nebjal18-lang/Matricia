/**
 * Visibilité des données de démonstration dans l'administration (décision D3).
 *
 * Par défaut, les lignes de démo (références DEMO-PAY-…, factures FAC-DEMO-…,
 * passerelle DEMO, films et organisations de démo) sont masquées. L'administrateur
 * les affiche par un réglage explicite `demo=1` dans l'URL. Rien n'est supprimé en base.
 */
export const ADMIN_DEMO_PARAM = "demo";
export const ADMIN_DEMO_REVEAL_VALUE = "1";

export const ADMIN_DEMO_PAYMENT_REFERENCE_PREFIX = "DEMO-PAY-";
export const ADMIN_DEMO_INVOICE_NUMBER_PREFIX = "FAC-DEMO-";

type QueryInput = string | Record<string, string | string[] | undefined> | null | undefined;

function readParam(input: QueryInput): string | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "string") return new URLSearchParams(input.startsWith("?") ? input.slice(1) : input).get(ADMIN_DEMO_PARAM);
  const value = input[ADMIN_DEMO_PARAM];
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}

/** Vrai seulement si l'administrateur a explicitement demandé les données de démo. */
export function isAdminDemoRevealed(input: QueryInput): boolean {
  return readParam(input) === ADMIN_DEMO_REVEAL_VALUE;
}

/** Construit la query string (avec `?` ou vide) en ajoutant ou retirant le réglage démo. */
export function adminDemoToggleQuery(query: string, reveal: boolean): string {
  const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  if (reveal) params.set(ADMIN_DEMO_PARAM, ADMIN_DEMO_REVEAL_VALUE);
  else params.delete(ADMIN_DEMO_PARAM);
  const suffix = params.toString();
  return suffix ? `?${suffix}` : "";
}
