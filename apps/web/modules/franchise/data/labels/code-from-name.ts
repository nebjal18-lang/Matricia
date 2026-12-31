/** « Sécurité réseau » gives SECURITE_RESEAU. A name without any Latin letter gives the fallback. */
export function codeFromName(name: string, fallback = ""): string {
  const code = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/gu, "_")
    .replace(/^[^A-Z]+|_+$/gu, "")
    .slice(0, 60);
  return code.length >= 2 ? code : fallback;
}
