import type { Metadata } from "next";
import { isLocale, type Locale } from "@/modules/shared/lib/i18n/locale";

export type PageTitleCopy = { readonly fr: string; readonly ar: string };

/**
 * Titre d’onglet propre à une page. Le gabarit « %s | Matricia » est défini
 * dans le layout de locale ; sans titre de page, l’onglet affiche « Matricia » seul.
 */
export async function pageTitleMetadata(params: Promise<{ locale: string }>, copy: PageTitleCopy): Promise<Metadata> {
  const { locale } = await params;
  const resolved: Locale = isLocale(locale) ? locale : "fr";
  return { title: copy[resolved] };
}
