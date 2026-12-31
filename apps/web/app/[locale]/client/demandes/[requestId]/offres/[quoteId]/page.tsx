import { loadLaunchFeatureEnv } from "@/modules/shared/lib/launch-features-server";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { ClientOfferDetailView } from "@/modules/client/screens/demandes/offer-detail";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { offerDetailMessages } from "@/modules/client/data/rfq/quote-detail-copy";
import { loadClientOfferDetail } from "@/modules/client/data/rfq/quote-detail-repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

export default async function OfferDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; requestId: string; quoteId: string }>;
  searchParams: Promise<{ organizationId?: string | string[]; versionId?: string | string[] }>;
}) {
  const [{ locale, requestId, quoteId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const selectedOrganizationId = typeof query.organizationId === "string" ? query.organizationId : null;
  const selectedQuery = selectedOrganizationId ? `?organizationId=${encodeURIComponent(selectedOrganizationId)}` : "";
  const versionId = typeof query.versionId === "string" ? query.versionId : undefined;
  const contextQuery = new URLSearchParams();
  if (selectedOrganizationId) contextQuery.set("organizationId", selectedOrganizationId);
  if (versionId) contextQuery.set("versionId", versionId);
  const languagePath = `/${locale}/client/demandes/${encodeURIComponent(requestId)}/offres/${encodeURIComponent(quoteId)}${contextQuery.size ? `?${contextQuery}` : ""}`;
  await loadLaunchFeatureEnv();
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  const organizationName = selectedOrganizationId
    ? ((await client.from("organizations").select("display_name").eq("id", selectedOrganizationId).limit(1)).data?.[0]?.display_name ?? null)
    : null;
  const result = await loadClientOfferDetail({
    locale,
    requestId,
    quoteId,
    organizationQuery: selectedQuery,
    organizationName,
    ...(versionId ? { versionId } : {}),
  });
  if (result.status === "unauthenticated") redirect(connexionHref(locale, { next: languagePath }));
  if (result.status === "not_found") notFound();
  if (result.status === "error") {
    return (
      <ClientAppShell
        locale={locale}
        selectedQuery={selectedQuery}
        languagePath={languagePath}
        selectedOrganizationId={selectedOrganizationId}
        userEmail={auth.user?.email ?? null}
        organizationName={organizationName}
        active="requests"
        title={locale === "ar" ? "عرض التفصيل" : "Détail de l’offre"}
        lead={locale === "ar" ? "تعذر تحميل هذا العرض." : "Impossible de charger cette offre."}
      >
        <main className="client-page">
          <p role="alert" className="client-card">
            {locale === "ar" ? "تعذر تحميل تفاصيل العرض." : "Impossible de charger le détail de l’offre."}
          </p>
        </main>
      </ClientAppShell>
    );
  }
  return (
    <ClientAppShell
      locale={locale}
      selectedQuery={selectedQuery}
      languagePath={languagePath}
      selectedOrganizationId={selectedOrganizationId}
      userEmail={auth.user?.email ?? null}
      organizationName={organizationName}
      active="requests"
      title={offerDetailMessages(locale).title}
      lead={offerDetailMessages(locale).lead}
    >
      <ClientOfferDetailView locale={locale} selectedQuery={selectedQuery} detail={result.value} />
    </ClientAppShell>
  );
}
