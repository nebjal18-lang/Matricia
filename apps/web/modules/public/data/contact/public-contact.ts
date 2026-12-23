/** Coordonnées publiques issues de la configuration d'entreprise approuvée. Aucune valeur n'est inventée. */
export type PublicContact = {
  email: string | null;
  phoneDisplay: string | null;
  /** `tel:` uniquement pour un numéro marocain complet (+212 suivi de 9 chiffres). */
  phoneHref: string | null;
  whatsappHref: string | null;
  address: string | null;
};

const emailPattern = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/u;

/** Renvoie les chiffres internationaux (212…) d'un numéro marocain, ou null si le format n'est pas reconnu. */
export function moroccanInternationalDigits(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/gu, "");
  const national = digits.startsWith("+") ? digits.slice(1) : digits.startsWith("00") ? digits.slice(2) : digits;
  if (/^212\d{9}$/u.test(national)) return national;
  if (/^0\d{9}$/u.test(national)) return `212${national.slice(1)}`;
  return null;
}

export function buildPublicContact(settings: Record<string, string | undefined> | null | undefined): PublicContact | null {
  if (!settings) return null;
  const clean = (key: string) => settings[key]?.trim() || null;
  const emailRaw = clean("supportEmail");
  const email = emailRaw && emailPattern.test(emailRaw) ? emailRaw : null;
  const phoneRaw = clean("supportPhone");
  const international = phoneRaw ? moroccanInternationalDigits(phoneRaw) : null;
  const address = [clean("address"), clean("city")].filter(Boolean).join(", ") || null;
  const contact: PublicContact = {
    email,
    phoneDisplay: phoneRaw,
    phoneHref: international ? `tel:+${international}` : null,
    whatsappHref: international ? `https://wa.me/${international}` : null,
    address,
  };
  return contact.email || contact.phoneDisplay || contact.address ? contact : null;
}
