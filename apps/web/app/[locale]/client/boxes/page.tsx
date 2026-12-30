import { loadLaunchFeatureEnv } from "@/modules/shared/lib/launch-features-server";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { isLaunchFeatureOpen } from "@/modules/shared/lib/launch-features";

/** `/[locale]/client/boxes` n’a pas de hub propre : renvoyer vers l’enveloppe Box de l’organisation. */
export default async function ClientBoxesIndexPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (!isLaunchFeatureOpen("CREDITS", await loadLaunchFeatureEnv())) notFound();
  
  const query = await searchParams;
  const paramsOut = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string" && value) paramsOut.set(key, value);
  }
  const suffix = paramsOut.size > 0 ? `?${paramsOut}` : "";
  redirect(`/${locale}/client/boxes/mon-enveloppe${suffix}`);
}
