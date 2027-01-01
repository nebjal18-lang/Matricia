import Link from "@/modules/shared/ui/intent-link";
import { Gauge,Layers,MapPin,PackageOpen,Search,Settings2 } from "lucide-react";
import type { ReactNode } from "react";
import { capacitySummaryStatus } from "@/modules/provider/data/qualification/capacity-summary";
import { interventionModeLabel,type InterventionMode } from "@/modules/provider/data/qualification/intervention-modes";
import type { ProviderService } from "@/modules/provider/data/qualification/model";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import { providerSearchQuery } from "@/modules/provider/data/spaces/list-rows";
import { GlobalAvailabilityNotice } from "@/modules/provider/screens/home/global-availability-notice";
import { getEligibilityReason,getProviderStatusLabel } from "@/modules/provider/screens/qualification/messages";
import { moroccoRegionName } from "@/modules/shared/lib/geo/morocco-regions";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading,type WorkspaceTone } from "@/modules/shared/ui/workspace-figures";

const capacityCopy: Record<string, { fr: string; ar: string; tone: "mint" | "peach" | "coral" }> = {
  AVAILABLE: { fr: "Ouvert aux demandes", ar: "مفتوح للطلبات", tone: "mint" },
  LIMITED: { fr: "Capacité limitée", ar: "قدرة محدودة", tone: "peach" },
  FULL: { fr: "Complet", ar: "ممتلئ", tone: "coral" },
  PAUSED: { fr: "En pause", ar: "متوقف", tone: "coral" },
  MIXED: { fr: "Variable selon le service", ar: "تختلف حسب الخدمة", tone: "peach" },
  NOT_DECLARED: { fr: "Non déclarée", ar: "غير مصرح بها", tone: "peach" },
};

/** Services the company declared, whether each one can receive requests, and where it works. */
export function ServicesBoard({ locale, query, services = [], domain, regions = [], interventionModes = [], availabilityBlock }: {
  locale: Locale;
  query: string;
  services?: readonly ProviderService[];
  domain?: string | undefined;
  regions?: readonly string[] | undefined;
  interventionModes?: readonly InterventionMode[] | undefined;
  availabilityBlock?: "FULL" | "PAUSED" | null | undefined;
}) {
  const ar = locale === "ar", tr = (fr: string, arabic: string) => (ar ? arabic : fr);
  const c = providerCopy(locale);
  const params = new URLSearchParams(query.replace(/^\?/u, ""));
  const search = params.get("q") ?? "", organizationId = params.get("organizationId");
  const base = providerSearchQuery(query, { q: undefined, domain: undefined });
  const qualification = `/${locale}/sous-traitant/qualification${base}`;
  const library = (service: ProviderService) => (ar ? service.libraryLabel.ar : service.libraryLabel.fr);
  const domains = [...new Set(services.map(library))];
  const visible = domain ? services.filter((service) => library(service) === domain) : services;
  const capacity = (status: string) => capacityCopy[status] ?? { fr: "Indisponible", ar: "غير متاحة", tone: "peach" as const };
  const summary = capacity(availabilityBlock ?? capacitySummaryStatus(services));
  const receiving = services.filter((service) => service.eligibility.eligible).length;
  const days = (value: number | null) => value === null ? tr("Non précisé", "غير محدد") : tr(`${value} jour${value > 1 ? "s" : ""}`, `${value} يوم`);
  const facts: Array<[string, ReactNode]> = [
    [c.zones, regions.length ? regions.map((code) => moroccoRegionName(code, locale)).join(" · ") : tr("Aucune région : vous ne recevez aucune demande", "لا توجد جهة: لن تصلكم أي طلبات")],
    [c.modalities, interventionModes.length ? interventionModes.map((mode) => interventionModeLabel(mode, locale)).join(" · ") : c.capacityUnset],
  ];
  if (services.length === 0 && !search && !domain)
    return (
      <main className="client-page client-stack provider-services">
        <WorkspaceEmpty Icon={PackageOpen} title={c.svcEmpty} detail={tr("Déclarez ce que vous savez faire : Matricia vous envoie ensuite les demandes qui correspondent.", "صرحوا بما تتقنونه: ترسل لكم ماتريسيا بعد ذلك الطلبات المناسبة.")}>
          <HashAwareLink className="client-cta" href={`${qualification}#capacite`}>{c.addService}</HashAwareLink>
        </WorkspaceEmpty>
      </main>
    );
  return (
    <main className="client-page client-stack provider-services">
      {availabilityBlock ? <GlobalAvailabilityNotice locale={locale} block={availabilityBlock} href={`/${locale}/tableau-de-bord${base}`} /> : null}
      <WorkspaceFigures title={c.svcTitle} items={[
        { id: "declared", label: tr("Services déclarés", "خدمات مصرح بها"), value: services.length, tone: "violet", Icon: Layers },
        { id: "receiving", label: tr("Services qui reçoivent des demandes", "خدمات تستقبل الطلبات"), value: receiving, tone: receiving ? "mint" : "coral", Icon: PackageOpen },
        { id: "capacity", label: c.availability, value: ar ? summary.ar : summary.fr, tone: summary.tone as WorkspaceTone, Icon: Gauge },
        { id: "regions", label: tr("Régions couvertes", "الجهات المغطاة"), value: regions.length, tone: regions.length ? "peach" : "coral", Icon: MapPin },
      ]} />
      <section className="client-card" id="services-declares" aria-labelledby="services-declared-title">
        <WorkspaceHeading id="services-declared-title" Icon={Layers} title={c.declared} detail={c.svcExamined}>
          <HashAwareLink className="client-ghost-link" href={`${qualification}#capacite`}><Settings2 className="size-4" aria-hidden />{tr("Mettre à jour ma capacité", "تحديث قدرتي")}</HashAwareLink>
        </WorkspaceHeading>
        <form className="client-top-search" role="search" action={`/${locale}/sous-traitant/services`} method="get">
          {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
          <Search className="size-4" aria-hidden />
          <label className="sr-only" htmlFor="provider-service-search">{c.searchService}</label>
          <input id="provider-service-search" name="q" defaultValue={search} placeholder={c.searchService} />
        </form>
        {domains.length > 1 ? (
          <nav className="client-tabs" aria-label={tr("Domaines", "المجالات")}>
            <Link href={`/${locale}/sous-traitant/services${providerSearchQuery(query, { domain: undefined })}`} aria-current={domain ? undefined : "page"}>{c.all}</Link>
            {domains.map((label) => <Link key={label} href={`/${locale}/sous-traitant/services${providerSearchQuery(query, { domain: label })}`} aria-current={domain === label ? "page" : undefined}>{label}</Link>)}
          </nav>
        ) : null}
        {visible.length === 0 ? (
          <p role="status">{tr("Aucun service ne correspond à cette recherche.", "لا توجد خدمة مطابقة لهذا البحث.")} <Link className="client-text-link" href={`/${locale}/sous-traitant/services${base}`}>{tr("Afficher tous mes services", "عرض كل خدماتي")}</Link></p>
        ) : (
          <div className="client-table-wrap" role="region" aria-labelledby="services-declared-title" tabIndex={0}>
            <table className="client-space-table">
              <thead><tr><th scope="col">{tr("Service", "الخدمة")}</th><th scope="col">{tr("Domaine", "المجال")}</th><th scope="col">{c.availability}</th><th scope="col">{c.delays}</th><th scope="col">{tr("Décision Matricia", "قرار ماتريسيا")}</th></tr></thead>
              <tbody>
                {visible.map((service) => {
                  const state = capacity(service.capacityStatus);
                  return (
                    <tr key={service.id}>
                      <td><strong>{ar ? service.label.ar : service.label.fr}</strong></td>
                      <td>{library(service)}</td>
                      <td><span className="client-status-chip" data-tone={state.tone}>{ar ? state.ar : state.fr}</span></td>
                      <td>{days(service.leadTimeDays)}</td>
                      <td>
                        {service.eligibility.eligible ? <span className="client-status-chip" data-tone="mint">{tr("Reçoit des demandes", "تستقبل الطلبات")}</span> : <>
                          {getProviderStatusLabel(locale, service.requestStatus)}
                          {service.eligibility.reasons.map((reason) => <small key={reason} className="block">{getEligibilityReason(locale, reason)}</small>)}
                        </>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="client-card" aria-labelledby="services-where-title">
        <WorkspaceHeading id="services-where-title" Icon={MapPin} tone="peach" title={tr("Où et comment je travaille", "أين وكيف أعمل")} detail={tr("Les demandes proposées respectent ces choix.", "تحترم الطلبات المقترحة هذه الاختيارات.")}>
          <HashAwareLink className="client-ghost-link" href={`${qualification}#zones`}>{regions.length ? tr("Modifier mes régions", "تعديل جهاتي") : tr("Déclarer mes régions", "التصريح بجهاتي")}</HashAwareLink>
        </WorkspaceHeading>
        <dl className="ws-lines">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <p className="client-access-note">{c.publicNote}</p>
      </section>
    </main>
  );
}
