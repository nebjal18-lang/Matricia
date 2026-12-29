import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { ProviderQuoteWorkbenchPage } from "@/modules/provider/screens/spaces/nested-screens";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Devis", ar: "عرض" });
}

export default async function ProviderQuoteDetailPage(props: {
  params: Promise<{ locale: string; quoteId: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  return ProviderQuoteWorkbenchPage({ ...props, mode: "create" });
}
