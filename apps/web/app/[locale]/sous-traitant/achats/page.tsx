import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { notFound, redirect } from "next/navigation";
import { providerLegacyRedirect } from "@/modules/provider/data/spaces/legacy-routes";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

/** Purchases are now shown in the Mode Client page. */
export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Mes achats", ar: "مشترياتي" });
}

export default async function ProviderPurchasesRedirect({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  redirect(providerLegacyRedirect(locale, "achats", query) ?? `/${locale}/sous-traitant/mode-client`);
}
