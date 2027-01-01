import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { loadAdminVolumeDemand } from "@/modules/admin/data/catalog/repository";
import { loadAdminVolume } from "@/modules/admin/data/volume/repository";
import { loadVolumeServiceNames } from "@/modules/admin/data/volume/service-names";
import { loadAdminProviderNames } from "@/modules/admin/data/providers/repository";
import { AdminVolumePanel } from "@/modules/admin/screens/achats-groupes/admin-volume-panel";
import { VolumeDemandPanel } from "@/modules/admin/screens/achats-groupes/volume-demand-panel";
import { VolumeNegotiatePanel } from "@/modules/admin/screens/achats-groupes/volume-negotiate-panel";
import { getMessages } from "@/modules/admin/screens/achats-groupes/messages";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const m = getMessages(locale);
  const [result, demand, providers] = await Promise.all([loadAdminVolume(), loadAdminVolumeDemand(), loadAdminProviderNames()]);
  const providerOptions = providers.status === "success" ? providers.providers : [];
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/achats-groupes` }));
  const serviceNames = result.status === "success"
    ? await loadVolumeServiceNames(locale, [
        ...result.value.pools.map((item) => item.sku_code),
        ...(result.value.agreements ?? []).map((item) => item.sku_code),
        ...(result.value.skus ?? []).map((item) => item.code),
        ...(demand.status === "success" ? [...demand.value.history, ...demand.value.forecasts].map((item) => item.sku_code) : []),
      ])
    : {};
  return (
    <AdminModulePage locale={locale} active="finance" path="achats-groupes" title={m.title} lead={m.description}>
      {result.status === "error" ? (
        <WorkspaceFailure locale={locale} reason={result.reason === "FORBIDDEN" ? "FORBIDDEN" : "UNAVAILABLE"} returnPath={`/${locale}/administration/achats-groupes`} />
      ) : (
        <div className="client-page">
          <AdminVolumePanel locale={locale} dashboard={result.value} m={m} serviceNames={serviceNames} keys={{ allocate: randomUUID(), consume: randomUUID() }} />
          <VolumeNegotiatePanel locale={locale} dashboard={result.value} serviceNames={serviceNames} ownerOrganizationId={query.organizationId ?? result.value.agreements?.[0]?.owner_organization_id ?? null} providerOptions={providerOptions} keys={{ negotiate: randomUUID(), activate: randomUUID() }} />
          {demand.status === "success" ? <VolumeDemandPanel locale={locale} demand={demand.value} serviceNames={serviceNames} /> : null}
        </div>
      )}
    </AdminModulePage>
  );
}
