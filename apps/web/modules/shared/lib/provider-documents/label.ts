import type { Locale } from "@/modules/shared/lib/i18n/locale";

const KIND_LABELS: Record<string, [string, string]> = {
  LEGAL: ["Document juridique", "وثيقة قانونية"],
  FISCAL: ["Document fiscal", "وثيقة ضريبية"],
  INSURANCE: ["Attestation d’assurance", "شهادة التأمين"],
  CERTIFICATION: ["Certification", "شهادة اعتماد"],
  LICENSE: ["Licence", "رخصة"],
  ACCREDITATION: ["Agrément", "اعتماد"],
  REFERENCE: ["Référence client", "مرجع عميل"],
  PORTFOLIO: ["Portfolio", "معرض الأعمال"],
  PARTNER_CONTRACT: ["Contrat de partenariat", "عقد شراكة"],
};

const CODE_LABELS: Record<string, [string, string]> = {
  IDENTITY_LEGAL: ["Registre de commerce", "السجل التجاري"],
  IDENTITY_FISCAL: ["Attestation de régularité fiscale", "شهادة الوضعية الجبائية"],
  IDENTITY_INSURANCE: ["Assurance professionnelle", "التأمين المهني"],
  REGISTRE_COMMERCE: ["Registre de commerce", "السجل التجاري"],
  ATTESTATION_FISCALE: ["Attestation de régularité fiscale", "شهادة الوضعية الجبائية"],
  ASSURANCE_RC_PRO: ["Assurance responsabilité civile professionnelle", "تأمين المسؤولية المدنية المهنية"],
  RC_PRO: ["Assurance responsabilité civile professionnelle", "تأمين المسؤولية المدنية المهنية"],
  CERTIFICATION_QUALITE: ["Certification qualité", "شهادة الجودة"],
  REFERENCE_CLIENT: ["Référence client", "مرجع عميل"],
  CA_ANNUEL: ["Chiffre d’affaires annuel", "رقم المعاملات السنوي"],
};

const pick = (pair: [string, string], locale: Locale) => (locale === "ar" ? pair[1] : pair[0]);

export function providerDocumentKindLabel(kind: string, locale: Locale): string {
  const pair = KIND_LABELS[kind];
  return pair ? pick(pair, locale) : kind;
}

/**
 * A provider document is stored under a technical code. People read a name instead: the known name of
 * the code, else the kind of document it ends with, else the code itself written as words.
 */
export function providerDocumentLabel(code: string, locale: Locale): string {
  if (!/^[A-Z0-9]+(?:_[A-Z0-9]+)*$/u.test(code)) return code;
  const known = CODE_LABELS[code.replace(/^DEMO_/u, "")];
  if (known) return pick(known, locale);
  const kind = Object.keys(KIND_LABELS).find((item) => code === item || code.endsWith(`_${item}`));
  if (kind) return providerDocumentKindLabel(kind, locale);
  // Short tokens are acronyms (ISO, RC, CA): they keep their capitals.
  const words = code.split("_").map((word) => (word.length <= 3 ? word : word.toLowerCase())).join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
