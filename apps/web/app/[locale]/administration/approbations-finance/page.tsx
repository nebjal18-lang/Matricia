import { notFound,redirect } from "next/navigation";
import { loadFinanceApprovals } from "@/modules/admin/data/finance-approvals/repository";
import { FinanceApprovalPanel } from "@/modules/admin/screens/approbations-finance/panel";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { AdminStep11Gate } from "@/modules/admin/ui/admin-step11-gate";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const client = await getSupabaseServerClient(), path = `/${locale}/administration/approbations-finance`;
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) redirect(connexionHref(locale, { next: path }));
  const data = await loadFinanceApprovals(client), ar = locale === "ar";
  return (
    <AdminModulePage
      locale={locale} active="finance" path="approbations-finance"
      title={ar ? "الموافقات المالية" : "Approbations"}
      lead={ar ? "قرروا بشأن الطلبات المنتظرة، ثم تابعوا العمولات المتوقعة والفعلية." : "Décidez des demandes en attente, puis comparez les commissions prévues et réelles."}
    >
      <div className="client-page">
        {data ? <FinanceApprovalPanel locale={locale} actorId={auth.user.id} data={data} /> : <WorkspaceFailure locale={locale} reason="QUERY_FAILED" returnPath={path} />}
        <AdminStep11Gate locale={locale} current="approbations" />
      </div>
    </AdminModulePage>
  );
}
