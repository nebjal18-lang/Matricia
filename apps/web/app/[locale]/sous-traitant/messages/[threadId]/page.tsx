import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Conversation", ar: "محادثة" });
}

export { ProviderMessagesPage as default } from "@/modules/provider/screens/spaces/nested-screens";
