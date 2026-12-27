"use client";
import { useParams } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { NotFoundScreen } from "./not-found-screen";
/**
 * not-found.tsx ne reçoit aucun paramètre : la langue vient du segment [locale] déjà résolu.
 * Sans elle (segment inconnu), le français reste la langue de repli.
 */
export function LocaleNotFoundScreen() {
  const { locale } = useParams<{ locale?: string }>();
  return <NotFoundScreen locale={locale !== undefined && isLocale(locale) ? locale : "fr"} />;
}
