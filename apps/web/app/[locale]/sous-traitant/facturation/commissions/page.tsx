import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { renderProviderLedgerPage } from "@/modules/provider/screens/facturation/ledger-route";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Commissions", ar: "العمولات" });
}

export default async function ProviderCommissionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string;page?:string }>;
}) {
  return renderProviderLedgerPage("commissions", params, searchParams);
}
