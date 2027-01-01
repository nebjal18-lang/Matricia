/** « Bienvenue client » → BIENVENUE_CLIENT: people name things, the register needs a stable identifier. Empty when no Latin letter is left. */
export function codeFromName(name: string, maxLength = 64): string {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toUpperCase().replace(/[^A-Z0-9]+/gu, "_").replace(/^[^A-Z]+/u, "").slice(0, maxLength).replace(/_+$/u, "");
}
