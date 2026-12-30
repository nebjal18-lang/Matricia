import { prediagnosticServiceLabel } from "@/modules/public/data/prediagnostic/service-names";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { libraryName } from "@/modules/shared/lib/i18n/library-names";

const kinds = {
  RFQ: { fr: "Demande de devis", ar: "طلب عرض سعر" },
  DIAGNOSTIC: { fr: "Diagnostic", ar: "تشخيص" },
  PROVIDER: { fr: "Qualification", ar: "تأهيل" },
} as const;

/**
 * The first questionnaires were published with their code as a title (« RFQ COM-BRAND », « PROVIDER COM »). They are
 * read like the later ones (« Demande de devis — Identité de marque »); any other title stays as it was written.
 */
export function questionnaireDisplayName(title: string, locale: Locale): string {
  const match = /^(RFQ|DIAGNOSTIC|PROVIDER)[ _]([A-Z][A-Z0-9-]+)$/u.exec(title.trim());
  if (!match) return title;
  const kind = kinds[match[1] as keyof typeof kinds][locale], code = match[2]!;
  const subject = match[1] === "RFQ" ? prediagnosticServiceLabel(code, locale)?.name : libraryName(code, locale);
  return subject && subject !== code ? `${kind} — ${subject}` : `${kind} — ${code}`;
}
