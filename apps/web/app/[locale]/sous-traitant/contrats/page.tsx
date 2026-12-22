import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Contrats et avenants", ar: "العقود والملاحق" });
}

export { ProviderContractsPage as default } from "@/modules/provider/screens/missions/contracts-page";
