import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";

import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderVatStatusPanel } from "@/modules/provider/screens/vat-status/panel";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import { providerVatStatusSchema } from "@/modules/shared/lib/provider-vat/model";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Statut TVA", ar: "وضعية الضريبة على القيمة المضافة" });
}

export default async function ProviderVatStatusPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();

  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") {
    redirect(
      connexionHref(locale, {
        next: `/${locale}/sous-traitant/statut-tva${query.organizationId ? `?organizationId=${encodeURIComponent(query.organizationId)}` : ""}`,
      }),
    );
  }

  const m = providerVatMessages(locale);
  const contextState = providerContextReadState(space, query.organizationId);
  const result =
    !contextState && space.selectedOrganizationId
      ? await (await getSupabaseServerClient()).rpc("get_provider_vat_status_v1", { p_provider_organization_id: space.selectedOrganizationId })
      : null;
  const parsed = providerVatStatusSchema.safeParse(result?.data);
  const data = !result?.error && parsed.success ? parsed.data : null;
  const failure = contextState ?? (result?.error?.code === "42501" ? "forbidden" : "unavailable");
  const route = `/${locale}/sous-traitant/statut-tva${space.selectedQuery}`;

  return (
    <ProviderAppShell
      locale={locale}
      organizations={space.organizations}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="qualify"
      languagePath={route}
      title={m.title}
      lead={m.lead}
    >
      <main className="client-page">
        {!data || !space.selectedOrganizationId ? (
          <ProviderReadState locale={locale} state={failure} retryHref={route} />
        ) : (
          <ProviderVatStatusPanel
            locale={locale}
            organizationId={space.selectedOrganizationId}
            data={data}
            requestKey={randomUUID()}
            documentsHref={`/${locale}/sous-traitant/qualification${space.selectedQuery}#documents`}
          />
        )}
      </main>
    </ProviderAppShell>
  );
}
