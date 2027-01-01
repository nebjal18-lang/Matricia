import { CheckCircle2,Layers3 } from "lucide-react";
import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { parseCatalogQuery,serviceTypeLabel } from "@/modules/shared/lib/catalogue/model";
import { getPublishedCatalogService } from "@/modules/shared/lib/catalogue/repository";
import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { getCatalogMessages } from "../../messages";

export default async function PublishedServicePage({ params, searchParams }: {
  params: Promise<{ locale: string; librarySlug: string; serviceSlug: string }>;
  searchParams: Promise<{ release?: string | string[] }>;
}) {
  const [{ locale, librarySlug, serviceSlug }, rawQuery] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const copy = getCatalogMessages(locale);
  const query = parseCatalogQuery({ ...(rawQuery.release !== undefined && { releaseId: rawQuery.release }), librarySlug });
  const result = query.releaseId
    ? await getPublishedCatalogService({ locale, releaseId: query.releaseId, librarySlug, serviceSlug })
    : { status: "success" as const, detail: null };
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/catalogue/${librarySlug}/${serviceSlug}` }));
  const path = `/${locale}/catalogue/${encodeURIComponent(librarySlug)}/${encodeURIComponent(serviceSlug)}${query.releaseId ? `?release=${encodeURIComponent(query.releaseId)}` : ""}`;
  const shell = { locale, currentPath: path, clientActive: "needs", providerActive: "services", franchiseActive: "library" } as const;
  if (result.status === "error")
    return (
      <ConnectedAppShell {...shell} title={copy.serviceTitle}>
        <WorkspaceFailure locale={locale} reason="UNAVAILABLE" returnPath={`/${locale}/catalogue`} />
      </ConnectedAppShell>
    );

  const detail = result.detail;
  if (!detail)
    return (
      <ConnectedAppShell {...shell} title={copy.detailNotFoundTitle}>
        <main className="client-page client-stack">
          <WorkspaceEmpty Icon={Layers3} title={copy.detailNotFoundTitle} detail={copy.detailNotFoundDescription}>
            <Link className="client-cta min-h-11" href={`/${locale}/catalogue`}>
              {copy.allLibraries}
            </Link>
          </WorkspaceEmpty>
        </main>
      </ConnectedAppShell>
    );

  const { service, library } = detail;
  const characteristics = (
    [
      [copy.creditEligible, service.creditEligible],
      [copy.volumeEligible, service.volumeEligible],
      [copy.recurringEligible, service.recurringEligible],
      [copy.trialEligible, service.trialEligible],
      [copy.rfqRequired, service.rfqRequired],
    ] as const
  ).filter(([, enabled]) => enabled);
  return (
    <ConnectedAppShell {...shell} title={service.name} lead={service.shortDescription}>
      <main className="client-page client-stack">
        <p className="provider-breadcrumb">
          <Link className="client-text-link min-h-11" href={`/${locale}/catalogue?bibliotheque=${encodeURIComponent(library.slug)}&release=${encodeURIComponent(library.releaseId)}`}>
            {library.name}
          </Link>
        </p>
        <section className="client-card" aria-labelledby="service-about">
          <WorkspaceHeading id="service-about" Icon={Layers3} title={copy.aboutService} detail={`${detail.categoryName} · ${detail.subcategoryName}`} />
          <p className="whitespace-pre-line break-words">{service.longDescription}</p>
          <dl className="ws-lines">
            <div>
              <dt>{copy.serviceType}</dt>
              <dd>{serviceTypeLabel(service.serviceType, locale)}</dd>
            </div>
            <div>
              <dt>{copy.unit}</dt>
              <dd>{service.unitLabel}</dd>
            </div>
          </dl>
        </section>
        {characteristics.length ? (
          <section className="client-card" aria-labelledby="service-characteristics">
            <WorkspaceHeading id="service-characteristics" Icon={CheckCircle2} tone="mint" title={copy.characteristics} />
            <ul className="ws-checks">
              {characteristics.map(([label]) => (
                <li key={label} data-ok="true">
                  <CheckCircle2 aria-hidden="true" size={16} />
                  {label}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    </ConnectedAppShell>
  );
}
