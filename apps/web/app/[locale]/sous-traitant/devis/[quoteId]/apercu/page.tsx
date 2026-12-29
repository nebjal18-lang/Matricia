import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { ProviderQuotePreviewPage } from "@/modules/provider/screens/spaces/nested-screens";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Aperçu du devis", ar: "معاينة العرض" });
}

export default async function ProviderQuotePreviewRoute(props: {
  params: Promise<{ locale: string; quoteId: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  return ProviderQuotePreviewPage(props);
}
