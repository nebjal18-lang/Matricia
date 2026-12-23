import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { ProviderQuoteWorkbenchPage } from "@/modules/provider/screens/spaces/nested-screens";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Révision du devis", ar: "مراجعة العرض" });
}

export default async function ProviderQuoteRevisionPage(props: {
  params: Promise<{ locale: string; quoteId: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  return ProviderQuoteWorkbenchPage({ ...props, mode: "revise" });
}
