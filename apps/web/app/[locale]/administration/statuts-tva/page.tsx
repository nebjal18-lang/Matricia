import { notFound } from "next/navigation";
import { ProviderVatReviewPanel } from "@/modules/admin/screens/vat-status/panel";
import { adminReadFailure, sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";
import { casablancaDayKey } from "@/modules/shared/lib/format/display";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import { providerVatReviewsSchema } from "@/modules/shared/lib/provider-vat/model";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Statuts TVA des sous-traitants", ar: "وضعيات الضريبة للمقاولين من الباطن" });
}

export default async function ProviderVatReviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const m = providerVatMessages(locale);
  const context = await sensitivePageContext({
    locale,
    path: "statuts-tva",
    active: "finance",
    roles: ["SUPER_ADMIN", "MATRICIA_ADMIN", "FINANCE_MANAGER"],
    title: m.adminTitle,
    lead: m.adminLead,
  });
  if (context.status === "blocked") return context.view;
  const result = await (await getSupabaseServerClient()).rpc("list_provider_vat_status_reviews_v1");
  const parsed = providerVatReviewsSchema.safeParse(result.data);
  return context.wrap(
    <div className="client-page">
      {result.error || !parsed.success ? (
        <WorkspaceFailure locale={locale} reason={adminReadFailure(result.error)} returnPath={context.selfPath} />
      ) : (
        <ProviderVatReviewPanel locale={locale} data={parsed.data} today={casablancaDayKey(new Date())} />
      )}
    </div>,
  );
}
