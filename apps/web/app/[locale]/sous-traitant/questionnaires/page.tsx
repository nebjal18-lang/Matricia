import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { notFound, redirect } from "next/navigation";
import { providerLegacyRedirect } from "@/modules/provider/data/spaces/legacy-routes";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

/** The qualification questionnaire now lives in the qualification page. */
export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Questionnaires", ar: "الاستبيانات" });
}

export default async function ProviderQuestionnairesRedirect({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  redirect(providerLegacyRedirect(locale, "questionnaires", query) ?? `/${locale}/sous-traitant/qualification`);
}
