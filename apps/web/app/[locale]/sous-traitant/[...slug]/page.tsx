import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { notFound, redirect } from "next/navigation";
import { providerLegacyRedirect } from "@/modules/provider/data/spaces/legacy-routes";
import { resolveProviderNestedView } from "@/modules/provider/data/spaces/nested-views";
import { ProviderNestedPage } from "@/modules/provider/screens/spaces/nested-screens";
import { providerFallbackPath } from "@/modules/shared/lib/connected-space/nested-fallbacks";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Espace sous-traitant", ar: "فضاء المقاول من الباطن" });
}

export default async function ProviderNestedFallbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale) || !slug?.length) notFound();
  const legacy = providerLegacyRedirect(locale, slug.join("/"), await searchParams);
  if (legacy) redirect(legacy);
  const nested = resolveProviderNestedView(slug);
  const destination = providerFallbackPath(slug);
  if (!nested && destination === slug.join("/")) notFound();
  return ProviderNestedPage({ params: Promise.resolve({ locale, slug }), searchParams });
}
