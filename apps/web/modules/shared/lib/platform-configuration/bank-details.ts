/**
 * Coordonnées bancaires de Matricia pour recevoir les virements des prestataires (décision D-05).
 * Elles font partie de la configuration d'entreprise gouvernée : double validation, audit, version.
 * Le contrôle de format ne remplace pas la vérification par l'équipe finance auprès de la banque.
 */
export type MatriciaTransferDetails = { holder: string; bankName: string; rib: string; iban: string | null };

export function normalizeRib(raw: string): string {
  return raw.replace(/[\s.-]/gu, "");
}

export function normalizeIban(raw: string): string {
  return raw.replace(/\s/gu, "").toUpperCase();
}

export function isMoroccanRib(value: string): boolean {
  return /^\d{24}$/u.test(value);
}

/** IBAN marocain : MA, deux chiffres de contrôle, puis les 24 chiffres du RIB ; somme de contrôle ISO 13616 (modulo 97). */
export function isValidMoroccanIban(value: string): boolean {
  if (!/^MA\d{26}$/u.test(value)) return false;
  const rearranged = value.slice(4) + value.slice(0, 4);
  const digits = rearranged.replace(/[A-Z]/gu, (letter) => String(letter.charCodeAt(0) - 55));
  return BigInt(digits) % 97n === 1n;
}

export function formatRib(rib: string): string {
  return `${rib.slice(0, 3)} ${rib.slice(3, 6)} ${rib.slice(6, 22)} ${rib.slice(22)}`;
}

export function formatIban(iban: string): string {
  return iban.replace(/(.{4})/gu, "$1 ").trim();
}

/** Renvoie les coordonnées à afficher, ou null tant que le RIB, le titulaire et la banque ne sont pas tous valides. */
export function buildMatriciaTransferDetails(settings: Record<string, string | undefined> | null | undefined): MatriciaTransferDetails | null {
  if (!settings) return null;
  const clean = (key: string) => settings[key]?.trim() ?? "";
  const rib = normalizeRib(clean("bankRib"));
  const holder = clean("bankAccountHolder");
  const bankName = clean("bankName");
  if (!isMoroccanRib(rib) || holder.length < 2 || bankName.length < 2) return null;
  const iban = normalizeIban(clean("bankIban"));
  return { holder, bankName, rib, iban: isValidMoroccanIban(iban) && iban.endsWith(rib) ? iban : null };
}
