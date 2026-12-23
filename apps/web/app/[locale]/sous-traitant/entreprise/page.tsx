import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Équipe et sécurité", ar: "الفريق والأمان" });
}

export { ProviderCompanyPage as default } from "@/modules/provider/screens/spaces/nested-screens";
