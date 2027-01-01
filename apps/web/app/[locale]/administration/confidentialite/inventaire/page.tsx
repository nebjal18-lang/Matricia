import { privacyRequestNames } from "@/modules/admin/data/privacy-request-names";
import { dsrDeliveryConsoleSchema } from "@/modules/admin/screens/privacy/delivery/model";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { DsrAllWorkspace } from "@/modules/admin/screens/privacy/inventory/panel";
export default async function DsrAllInventoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ draftId?: string; requestId?: string; packageId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) redirect(connexionHref(locale, { next: `/${locale}/administration/confidentialite/inventaire` }));
  const [requests, delivery] = await Promise.all([client.rpc("get_admin_privacy_requestsv1"), client.rpc("get_dsr_delivery_requestsv1", { p_staff: true, p_page: 1 })]);
  const names = privacyRequestNames(requests.data, locale),
    listed = dsrDeliveryConsoleSchema.safeParse(delivery.data);
  const openRequests = (listed.success ? listed.data.requests : [])
    .filter((item) => item.status === "IN_REVIEW" && item.scope?.requested_scopes.includes("ALL"))
    .map((item) => ({
      id: item.id,
      label: names[item.id] ? `${names[item.id]!.name} · ${formatDateTimeCasablanca(names[item.id]!.dueAt, locale)}` : locale === "ar" ? "طلب نسخة كاملة" : "Demande de copie complète",
    }));
  return (
    <AdminModulePage
      locale={locale}
      active="actors"
      actorCurrent="privacy"
      path="confidentialite/inventaire"
      title={locale === "ar" ? "جرد البيانات" : "Inventaire des données"}
      lead={locale === "ar" ? "حددوا أين تُحفظ البيانات ثم أعدوا النسخة الكاملة لشخص." : "Listez où sont gardées les données, puis préparez la copie complète d’une personne."}
    >
      <div className="client-page">
        <DsrAllWorkspace openRequests={openRequests} locale={locale} initialDraftId={query.draftId} initialRequestId={query.requestId} initialPackageId={query.packageId} />
        <Link className="client-ghost-link justify-self-start" href={`/${locale}/administration/confidentialite`}>
          {locale === "ar" ? "العودة إلى الخصوصية" : "Retour à la confidentialité"}
        </Link>
      </div>
    </AdminModulePage>
  );
}
