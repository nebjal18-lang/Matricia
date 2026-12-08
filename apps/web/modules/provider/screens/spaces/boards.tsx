import {capacitySummaryStatus} from "@/modules/provider/data/qualification/capacity-summary";
import {interventionModeLabel,type InterventionMode} from "@/modules/provider/data/qualification/intervention-modes";
import { AvailabilitySwitch } from "@/modules/provider/screens/home/availability-switch";
import {moroccoRegionLabel} from "@/modules/shared/lib/geo/morocco-regions";
import Link from "next/link";
import { ArrowRight, CheckSquare, ClipboardList, Cloud, FileText, Paperclip, Plus, Search, Star, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { formatMinor, type BillingDashboard } from "@/modules/provider/data/billing/model";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import { providerSearchQuery, type ProviderListRow } from "@/modules/provider/data/spaces/list-rows";
import { canApplyProviderSpaceDemo, demoProviderSpaces } from "@/modules/provider/data/spaces/demo";
import type { ProviderHomeSnapshot } from "@/modules/provider/data/home/repository";
import { toProviderPriorityRows, type ProviderHomeCounts, type ProviderPrioritySituation } from "@/modules/provider/data/home/view-model";
import type { ProviderDashboard, ProviderDocument, ProviderService } from "@/modules/provider/data/qualification/model";
import type { ProviderReputationDashboard } from "@/modules/provider/data/reputation/model";
import { getEligibilityReason, getProviderStatusLabel } from "@/modules/provider/screens/qualification/messages";
import type { UserActionItem } from "@/modules/shared/lib/action-center/model";
import { organizationDisplayLabel } from "@/modules/shared/lib/directory-presentation";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { JourneyGlyph } from "@/modules/shared/ui/journey-glyph";
import { resolveProviderHomeView, type ProviderHomeView } from "@/modules/provider/data/home/stage";
import { QualificationOverview } from "@/modules/provider/screens/qualification/qualification-overview";
import { ProviderHomeKpis, ProviderHomeMatricia, ProviderHomeAdvice, ProviderHomeRestricted, ProviderHomeUnlocks } from "@/modules/provider/screens/home/home-sections";
import { buildProviderAdvice } from "@/modules/provider/data/home/advice";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const providerServiceDomainCodes: Record<string, readonly [string, string]> = {
  IT: ["Informatique", "معلوميات"],
  COM: ["Communication", "تواصل"],
  ACC: ["Comptabilité", "محاسبة"],
  LEGAL: ["Juridique", "قانوني"],
  HR: ["Ressources humaines", "موارد بشرية"],
  INS: ["Assurance", "تأمين"],
  LOG: ["Logistique", "لوجستيك"],
  BTP: ["BTP", "بناء"],
  QHSE: ["Qualité / HSE", "جودة"],
  SALES: ["Commercial", "تجاري"],
};

function providerServiceDomainLabel(domain: string, locale: Locale): string {
  const mapped = providerServiceDomainCodes[domain];
  if (mapped) return locale === "ar" ? mapped[1] : mapped[0];
  return domain;
}

function formatBillingDate(value: string | null | undefined, locale: Locale): string {
  if (!value) return "—";
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return value;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : "fr-MA", {
    dateStyle: "medium",
    timeZone: "Africa/Casablanca",
  }).format(new Date(ms));
}

function capacityStatusLabel(status: string, locale: Locale, fallback: string) {
  if(status==="UNAVAILABLE")return locale==="ar"?"حالة التوافر غير متاحة":"Disponibilité indisponible";
  const normalized = status.trim().toUpperCase();
  if (!status || status === "—" || status === fallback) return fallback;
  if (normalized === "AVAILABLE" || normalized === "OPEN" || normalized === "OPEN_TO_OPPORTUNITIES") {
    return locale === "ar" ? "مفتوح للفرص" : "Ouvert aux opportunités";
  }
  if (normalized === "LIMITED" || normalized === "PARTIAL") {
    return locale === "ar" ? "قدرة محدودة" : "Capacité limitée";
  }
  if(normalized==="MIXED")return locale==="ar"?"تختلف حسب الخدمة":"Variable selon le service";
  if(normalized==="NOT_DECLARED")return locale==="ar"?"غير معلنة":"Non déclarée";
  if(normalized==="FULL")return locale==="ar"?"ممتلئة":"Complète";
  if(normalized==="PAUSED")return locale==="ar"?"متوقفة":"En pause";
  if (normalized === "UNAVAILABLE" || normalized === "CLOSED") {
    return locale === "ar" ? "غير متاح" : "Indisponible";
  }
  return status;
}

function SearchForm({
  locale,
  path,
  query,
  label,
  value,
}: {
  locale: Locale;
  path: string;
  query: string;
  label: string;
  value?: string;
}) {
  const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  const organizationId = params.get("organizationId");
  const tab = params.get("tab");
  const domain = params.get("domain");
  return (
    <form className="client-top-search" action={`/${locale}/sous-traitant/${path}`} method="get" role="search">
      {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
      {tab ? <input type="hidden" name="tab" value={tab} /> : null}
      {domain ? <input type="hidden" name="domain" value={domain} /> : null}
      <Search className="size-4" aria-hidden />
      <label className="sr-only" htmlFor={`provider-search-${path}`}>{label}</label>
      <input id={`provider-search-${path}`} name="q" defaultValue={value ?? params.get("q") ?? ""} placeholder={label} />
    </form>
  );
}

function TabLink({ href, current, children }: { href: string; current: boolean; children: ReactNode }) {
  return <a href={href} aria-current={current ? "page" : undefined}>{children}</a>;
}

function Cta({ href, children, soft = false }: { href: string; children: ReactNode; soft?: boolean }) {
  return <HashAwareLink href={href} className={soft ? "client-soft-link" : "client-ghost-link"}>{children}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></HashAwareLink>;
}

const treatIcons = [ClipboardList, FileText, Paperclip, CheckSquare] as const;

function treatBadge(situation: ProviderPrioritySituation, locale: Locale) {
  const fr = locale === "fr";
  if (situation === "CONSULTATION") return fr ? "Nouvelle" : "جديدة";
  if (situation === "QUOTE_DRAFT" || situation === "QUOTE_DUE") return fr ? "À finaliser" : "للإنهاء";
  if (situation === "DOCUMENT") return fr ? "Pièce demandée" : "وثيقة مطلوبة";
  if (situation === "MILESTONE" || situation === "DELIVERABLE_REJECTED") return fr ? "À préparer" : "للتحضير";
  return fr ? "À traiter" : "للمعالجة";
}

function treatTone(situation: ProviderPrioritySituation): "sky" | "peach" | "mint" | "violet" {
  if (situation === "CONSULTATION") return "sky";
  if (situation === "QUOTE_DRAFT" || situation === "QUOTE_DUE") return "peach";
  if (situation === "DOCUMENT") return "mint";
  return "violet";
}

export function ProviderHomeBoard({
  locale,
  query,
  actionItems,
  snapshot,
  availabilityKey,
}: {
  locale: Locale;
  query: string;
  actionItems?: readonly UserActionItem[];
  snapshot?: ProviderHomeSnapshot;
  availabilityKey?: string;
  organizationName?: string | null;
}) {
  const c = providerCopy(locale);
  const demo = demoProviderSpaces(locale, query);
  const live = actionItems !== undefined || snapshot !== undefined || !canApplyProviderSpaceDemo();
  // Treat-now is exclusively domain-backed (snapshot invitations/quotes). Ignoring actionItems
  // prevents dual-role demos from injecting admin command-center rows after Suspense resolves.
  void actionItems;
  const domainTreatSource = snapshot?.status === "success" ? snapshot.treatItems : [];
  const liveTreat = toProviderPriorityRows(domainTreatSource.slice(0, 4), locale, query).map((row, index) => ({
    id: row.id,
    title: row.title,
    badge: treatBadge(row.situation, locale),
    detail: row.dossier,
    href: row.href,
    situation: row.situation,
    tone: treatTone(row.situation),
    icon: treatIcons[index] ?? FileText,
  }));
  // Open consultations stand in when no domain action is queued: the provider always sees available work.
  const consultFallback = snapshot?.status === "success" ? snapshot.consultations.map((row) => ({
    id: `consult:${row.id}`,
    title: row.title,
    badge: row.status,
    detail: locale === "ar" ? "طلب عميل متوافق مع خدماتكم" : "Demande client compatible avec vos services",
    href: row.href,
    situation: "CONSULTATION" as const,
    tone: row.tone,
    icon: FileText,
  })) : [];
  const treatRows = live
    ? (liveTreat.length > 0 ? liveTreat : consultFallback)
    : demo.treat.map((item, index) => ({ ...item, situation: "CONSULTATION" as const, icon: treatIcons[index] ?? FileText }));
  const capacity = live
    ? (snapshot?.status === "success" ? snapshot.capacity : { status: c.capacityUnset, domains: c.capacityUnset, zones: c.capacityUnset })
    : demo.capacity;
  const capacityStatus = capacityStatusLabel(capacity.status, locale, c.capacityUnset);
  const treatSeeAllHref = (() => {
    const situations = new Set(treatRows.map((row) => row.situation));
    if (situations.has("MILESTONE") || situations.has("DELIVERABLE_REJECTED") || situations.has("CONTRACT")) {
      return `/${locale}/sous-traitant/missions${query}`;
    }
    if (situations.has("DOCUMENT")) return `/${locale}/sous-traitant/documents${query}`;
    if (situations.has("INVOICE")) return `/${locale}/sous-traitant/facturation${query}`;
    if (situations.has("QUOTE_DRAFT") || situations.has("QUOTE_DUE")) {
      return `/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "drafts" })}`;
    }
    return `/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "answer" })}`;
  })();
  const view: ProviderHomeView = snapshot === undefined ? "qualified" : resolveProviderHomeView(snapshot);
  const progress = snapshot?.status === "success" ? snapshot.qualification ?? null : null;
  const counts: ProviderHomeCounts = snapshot?.counts ?? { consultationsDue: null, quotesInProgress: null, activeMissions: null, deliverablesDue: null, invoicesOutstanding: null };
  const unavailable = view === "unavailable" ? (
    <p role="alert" className="client-card">{locale === "ar" ? "تعذر تحميل ملخص نشاطكم. أعيدوا المحاولة بعد قليل." : "Le résumé de votre activité n’a pas pu être chargé. Réessayez dans un instant."}</p>
  ) : null;
  const ar = locale === "ar";
  if (view === "unqualified") {
    return (
      <main className="client-page provider-home" data-home-view="unqualified">
        {progress ? <QualificationOverview locale={locale} query={query} progress={progress} /> : null}
        <ProviderHomeUnlocks locale={locale} />
      </main>
    );
  }
  if (view === "restricted") {
    return (
      <main className="client-page provider-home" data-home-view="restricted">
        <ProviderHomeRestricted locale={locale} query={query} blockers={snapshot?.blockers ?? []} />
      </main>
    );
  }
  const orgName = snapshot?.status === "success" ? snapshot.organizationName : null;
  const reputation = live && snapshot?.status === "success" ? snapshot.reputation : null;
  return (
    <main className="client-page provider-home" data-home-view={view}>
      {unavailable}
      <section className="client-card provider-home-hello" aria-labelledby="provider-home-hello">
        <div>
          <h2 id="provider-home-hello">{orgName ? (ar ? `مرحبا، ${orgName}` : `Bonjour, ${orgName}`) : (ar ? "مرحبا" : "Bonjour")}</h2>
          <p>{ar ? "هذا ما ينتظركم اليوم." : "Voici ce qui vous attend aujourd’hui."}</p>
        </div>
        {snapshot?.status === "success" && snapshot.organizationId ? (
          <AvailabilitySwitch
            locale={locale}
            organizationId={snapshot.organizationId}
            current={snapshot.capacity.status}
            detailsHref={`/${locale}/sous-traitant/qualification${query}#capacite`}
            idempotencyKey={availabilityKey ?? "00000000-0000-4000-8000-000000000000"}
          />
        ) : (
          <p className="provider-home-availability">
            <span>{c.availability}</span>
            <strong className="provider-capacity-status" data-open={capacityStatus === c.capacityOpen || /ouvert|مفتوح|disponible|متاح/i.test(capacityStatus) ? "true" : undefined}><i aria-hidden />{capacityStatus}</strong>
            <Link href={`/${locale}/sous-traitant/qualification${query}#capacite`} className="client-text-link">{ar ? "تغيير" : "Modifier"}</Link>
          </p>
        )}
      </section>

      {snapshot?.status === "success" && snapshot.advice ? <ProviderHomeAdvice locale={locale} advice={buildProviderAdvice(snapshot.advice, locale, query)} /> : null}

      {/* Nothing to do: the objective banner already says so, the card would only repeat it. */}
      {treatRows.length > 0 ? (
      <article className="client-card provider-home-treat" aria-labelledby="provider-treat-now">
        <header className="client-priority-head">
          <div>
            <h2 id="provider-treat-now"><Zap aria-hidden className="size-4" />{ar ? "ما يجب فعله الآن" : "À faire maintenant"}</h2>
            <p>{ar ? "الأكثر استعجالا أولا. زر واحد لكل إجراء." : "Le plus urgent d’abord. Un bouton par action."}</p>
          </div>
          <Link href={treatSeeAllHref} className="client-text-link">{c.seeAll} →</Link>
        </header>
        <div className="provider-treat">
          {treatRows.slice(0, 5).map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.id} href={item.href} className="provider-treat-card">
                <span className="client-feed-icon" data-tone={item.tone}><Icon className="size-4" aria-hidden /></span>
                <div>
                  <span className="provider-treat-badge" data-tone={item.tone}>{item.badge}</span>
                  <h3>{item.title}</h3>
                  <p>{item.detail}</p>
                </div>
                <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
              </Link>
            );
          })}
        </div>
      </article>
      ) : null}

      {live ? <ProviderHomeKpis locale={locale} query={query} counts={counts} /> : null}
      {live ? (
        <section className="client-board provider-home-grid">
          <ProviderHomeMatricia locale={locale} query={query} balance={snapshot?.status === "success" ? snapshot.matriciaBalance : null} receivables={snapshot?.status === "success" ? snapshot.clientReceivables ?? null : null} />
          <article className="client-card provider-reputation-card" aria-labelledby="provider-home-reputation">
            <header><h2 id="provider-home-reputation"><Star aria-hidden className="size-4" />{ar ? "سمعتي" : "Ma réputation"}</h2></header>
            {reputation?.published === null
              ? <p role="alert">{ar ? "السمعة غير متاحة حاليا." : "Réputation indisponible pour le moment."}</p>
              : reputation && reputation.published > 0
                ? <p>{reputation.latest ?? c.received}</p>
                : <p>{ar ? "لا توجد آراء بعد. تظهر بعد أولى المهام المنجزة." : "Pas encore d’avis. Ils apparaîtront après vos premières missions terminées."}</p>}
            <Link href={`/${locale}/sous-traitant/reputation${query}`} className="client-ghost-link">{ar ? "عرض سمعتي" : "Voir ma réputation"}</Link>
          </article>
        </section>
      ) : null}
    </main>
  );
}

export function QualificationBoard({ locale, query, dashboard }: { locale: Locale; query: string; dashboard?: ProviderDashboard | null }) {
  const c = providerCopy(locale);
  const demo = demoProviderSpaces(locale, query);
  const live = dashboard !== undefined || !canApplyProviderSpaceDemo();
  const services = dashboard?.services ?? [];
  const documents = dashboard?.documents ?? [];
  const overall = dashboard?.profile?.overallStatus;
  const statusLabel = overall ? getProviderStatusLabel(locale, overall) : c.underReview;
  const blocking = services.flatMap((service) => service.eligibility.reasons);
  const profileReady = Boolean(dashboard?.profile);
  const servicesReady = services.length > 0;
  const docsReady = documents.length > 0;
  const capacityReady = services.length>0&&services.every(service=>service.capacityStatus!=="NOT_DECLARED");
  const checklist = live
    ? [
        { id: "profile", title: c.checkActivity, status: profileReady ? c.statusSent : c.statusOpen, tone: profileReady ? "mint" : "peach", href: `/${locale}/sous-traitant/qualification${query}#qualification`, action: profileReady ? "open" : "complete" },
        { id: "services", title: c.checkServices, status: servicesReady ? c.statusSent : c.statusOpen, tone: servicesReady ? "mint" : "peach", href: `/${locale}/sous-traitant/services${query}`, action: "open" as const },
        { id: "capacity", title: c.checkCapacity, status: capacityReady ? c.statusSent : c.statusOpen, tone: capacityReady ? "mint" : "peach", href: `/${locale}/sous-traitant/qualification${query}#capacite`, action: capacityReady ? "open" : "complete" },
        { id: "docs", title: c.checkDocs, status: docsReady ? c.statusSent : c.statusOpen, tone: docsReady ? "mint" : "peach", href: `/${locale}/sous-traitant/documents${query}`, action: docsReady ? "open" : "complete" },
        { id: "questionnaire", title: c.checkQuestionnaire, status: c.statusWaitPublish, tone: "violet" as const, href: `/${locale}/sous-traitant/questionnaires${query}`, action: "open" as const },
        { id: "decision", title: c.checkDecision, status: c.statusReview, tone: "violet" as const, href: `/${locale}/sous-traitant/qualification${query}`, action: "open" as const },
      ]
    : demo.checklist;
  const verified = live
    ? documents.filter((item) => item.status === "VERIFIED").map((item) => item.code)
    : demo.verified;
  const history = live
    ? documents.map((item) => ({ id: item.id, title: item.code, detail: `${getProviderStatusLabel(locale, item.kind)} · ${getProviderStatusLabel(locale, item.status)}` }))
    : demo.history;
  return (
    <main className="client-page provider-qualify">
      <section className="client-board">
        <article className="client-card provider-identity-card">
          <div className="provider-identity-main">
            <p className="client-space-label">{c.space}</p>
            <h2>{live && dashboard?.organizationName
              ? organizationDisplayLabel(dashboard.organizationName, locale)
              : (locale === "ar" ? "ملفكم المهني" : "Votre profil professionnel")}</h2>
            <p>{live && dashboard?.profile?.activitySummary
              ? dashboard.profile.activitySummary.slice(0, 220)
              : (locale === "ar" ? "صفوا نشاطكم وكفاءاتكم لاستكمال الملف." : "Décrivez votre activité et vos compétences pour compléter le dossier.")}</p>
            <div className="provider-chip-row">
              <span className="client-status-chip" data-tone={profileReady ? "mint" : "peach"}>{statusLabel}</span>
              {live && dashboard?.profile ? (
                <span className="provider-meta-chip">{locale === "ar" ? `فريق: ${dashboard.profile.teamSize}` : `Équipe : ${dashboard.profile.teamSize}`}</span>
              ) : null}
            </div>
          </div>
          <Cta href={`/${locale}/sous-traitant/qualification${query}#qualification`}>{c.completeFolder}</Cta>
        </article>
      </section>
      <section className="client-board provider-qualify-status">
        <article className="client-card client-priority-head">
          <div>
            <h2>{c.folderState}</h2>
            <p className="client-status">{statusLabel}</p>
            <p>{c.reviewNote}</p>
            {blocking.length > 0 ? (
              <ul className="client-feed" aria-label={c.verified}>
                {[...new Set(blocking)].map((reason) => <li key={reason}><span>{getEligibilityReason(locale, reason)}</span></li>)}
              </ul>
            ) : null}
          </div>
          <aside className="provider-process-note">
            <strong>{c.processTransparent}</strong>
            <p>{c.processNote}</p>
            <Cta href={`/${locale}/sous-traitant/qualification/certifications${query}`} soft>
              {locale === "ar" ? "الشهادات والمراجع" : "Certifications et références"}
            </Cta>
          </aside>
        </article>
      </section>
      <section className="client-board client-board-compare">
        <article className="client-card">
          <header><h2>{c.checklist}</h2></header>
          <p>{c.checklistLead}</p>
          <ul className="client-feed">
            {checklist.map((item) => (
              <li key={item.id}>
                <span><strong>{item.title}</strong></span>
                <em data-tone={item.tone}>{item.status}</em>
                <Cta href={item.href} soft={item.action === "complete"}>{item.action === "complete" ? c.complete : c.open}</Cta>
              </li>
            ))}
          </ul>
        </article>
        <article className="client-card">
          <header><h2>{c.verified}</h2></header>
          <p>{c.verifiedLead}</p>
          {verified.length === 0 ? (
            <p role="status" className="franchise-empty-panel">{locale === "ar" ? "لا توجد وثيقة موثّقة بعد." : "Aucune pièce encore vérifiée."}</p>
          ) : (
            <ul className="client-feed">
              {verified.map((item) => (
                <li key={item}><FileText className="size-4" aria-hidden /><span>{item}</span></li>
              ))}
            </ul>
          )}
          <p className="client-access-note">{c.notCert}</p>
        </article>
      </section>
      <section className="client-board">
        <article className="client-card">
          <header className="client-priority-head"><h2>{c.pieces}</h2><Cta href={`/${locale}/sous-traitant/qualification${query}#qualification`} soft>{c.addPiece}</Cta></header>
          <div className="provider-pieces-row">
            <Link href={`/${locale}/sous-traitant/qualification${query}#qualification`} className="client-drop">
              <Cloud className="size-6" aria-hidden />
              <p>{c.drop}</p>
              <small>{c.formats}</small>
            </Link>
            <p className="client-verified"><strong>{c.secureAccess}</strong><span>{c.secureLead}</span></p>
          </div>
        </article>
        <article className="client-card">
          <header><h2>{c.history}</h2></header>
          <p>{c.historyLead}</p>
          {history.length === 0 ? <p role="status">{locale === "ar" ? "لا سجل متاح بعد." : "Aucun historique disponible pour le moment."}</p> : (
            <>
              <ol className="client-journey">
                {history.map((item, index) => (
                  <li key={item.id} data-state={index === 0 ? "current" : "todo"}><span><JourneyGlyph index={index} /></span><small>{item.title}</small></li>
                ))}
              </ol>
              <ul className="client-feed">
                {history.map((item) => (
                  <li key={`${item.id}-d`}><span><strong>{item.title}</strong><small>{item.detail}</small></span></li>
                ))}
              </ul>
            </>
          )}
        </article>
      </section>
    </main>
  );
}

export function ServicesBoard({ locale, query, services, domain,regions,interventionModes }: { locale: Locale; query: string; services?: readonly ProviderService[]; domain?: string | undefined;regions?:readonly string[] | undefined;interventionModes?:readonly InterventionMode[] | undefined }) {
  const c = providerCopy(locale);
  const demo = demoProviderSpaces(locale, query);
  const live = services !== undefined || !canApplyProviderSpaceDemo();
  const declared = services ?? [];
  const groups = live
    ? [...declared.reduce((map, service) => {
        const label = locale === "ar" ? service.libraryLabel.ar : service.libraryLabel.fr;
        const current = map.get(label) ?? [];
        current.push(service);
        map.set(label, current);
        return map;
      }, new Map<string, ProviderService[]>())].map(([label, items]) => ({ id: label, domain: label, items }))
    : [];
  const visibleGroups = live && domain ? groups.filter((group) => group.domain === domain) : groups;
  const capacityLead = live
    ? capacityStatusLabel(capacitySummaryStatus(declared), locale, c.capacityUnset)
    : demo.capacity.status;
  const delayLead = live
    ? (declared[0]?.leadTimeDays !== null && declared[0] ? `${declared[0].leadTimeDays} j` : c.capacityUnset)
    : c.indicativeDelay;
  // Without any region the matching excludes the provider (audit PR-6): say it, do not just show "to fill in".
  const noRegion = live && (regions?.length ?? 0) === 0;
  const zonesLead = live ? regions?.map(code=>moroccoRegionLabel(code,locale)).join(" · ")||(locale==="ar"?"لا توجد جهة: لن تصلكم أي طلبات":"Aucune région : vous ne recevez aucune demande") : demo.capacity.zones;
  const modalitiesLead = live ? interventionModes?.map(mode=>interventionModeLabel(mode,locale)).join(" · ")||c.capacityUnset : c.presentialRemote;
  const capacityByServiceLead = live
    ? (declared.length ? String(declared.length) : c.capacityUnset)
    : String(demo.services.reduce((n, g) => n + g.items.length, 0));
  const skillOptions = live
    ? declared.map((item) => ({ id: item.id, title: locale === "ar" ? item.label.ar : item.label.fr, href: `/${locale}/sous-traitant/qualification${query}#capacite` }))
    : demo.services.flatMap((group) => group.items.map((item) => ({ id: item.id, title: item.title, href: `/${locale}/sous-traitant/qualification${query}#capacite` })));
  const capacityHref = `/${locale}/sous-traitant/qualification${query}#capacite`;
  return (
    <main className="client-page provider-services">
      <div className="provider-settings-layout">
        <div className="client-stack">
      <p className="client-safety">{c.svcExamined}</p>
      <section className="client-board client-board-compare">
        <article className="client-card">
          <header>
            <h2>{c.declared}</h2>
            <div className="client-table-tools">
              <SearchForm locale={locale} path="services" query={query} label={c.searchService} />
            </div>
          </header>
          <nav className="client-tabs" aria-label={c.declared}>
            <TabLink href={`/${locale}/sous-traitant/services${providerSearchQuery(query, { domain: undefined })}`} current={!domain}>{c.all}</TabLink>
            {(live ? groups : demo.services).map((group) => (
              <TabLink key={group.id} href={`/${locale}/sous-traitant/services${providerSearchQuery(query, { domain: group.domain })}`} current={domain === group.domain}>{providerServiceDomainLabel(group.domain, locale)}</TabLink>
            ))}
          </nav>
          {live && visibleGroups.length === 0 ? (
            <div>
              <p role="status">{c.svcEmpty}</p>
              <p className="client-access-note">{locale === "ar" ? "اختاروا مجالاً للبدء في التصريح بخدماتكم عبر التأهيل." : "Choisissez un domaine pour commencer à déclarer vos services via la qualification."}</p>
              <div className="provider-domain-empty">
                {[
                  { code: "IT", label: locale === "ar" ? "معلوميات" : "Informatique" },
                  { code: "COM", label: locale === "ar" ? "تواصل" : "Communication" },
                  { code: "ACC", label: locale === "ar" ? "محاسبة" : "Comptabilité" },
                  { code: "LEGAL", label: locale === "ar" ? "قانوني" : "Juridique" },
                  { code: "HR", label: locale === "ar" ? "موارد بشرية" : "Ressources humaines" },
                  { code: "INS", label: locale === "ar" ? "تأمين" : "Assurance" },
                  { code: "LOG", label: locale === "ar" ? "لوجستيك" : "Logistique" },
                  { code: "BTP", label: locale === "ar" ? "بناء" : "BTP" },
                  { code: "QHSE", label: locale === "ar" ? "جودة" : "Qualité / HSE" },
                  { code: "SALES", label: locale === "ar" ? "تجاري" : "Commercial" },
                ].map((domainItem) => (
                  <Link key={domainItem.code} href={`/${locale}/sous-traitant/qualification${providerSearchQuery(query, {})}#qualification`}>
                    <span aria-hidden>{domainItem.code.slice(0, 1)}</span>
                    {domainItem.label}
                  </Link>
                ))}
              </div>
            </div>
          ) : (
          <ul className="client-feed" id="services-declares">
            {live
              ? visibleGroups.map((group) => (
                  <li key={group.id} className="provider-service-group">
                    <span><strong>{providerServiceDomainLabel(group.domain, locale)}</strong></span>
                    <ul>
                      {group.items.map((item) => (
                        <li key={item.id}>
                          <span><strong>{locale === "ar" ? item.label.ar : item.label.fr}</strong><small>{capacityStatusLabel(item.capacityStatus, locale, c.capacityUnset)} · {item.requestStatus}</small></span>
                          <Cta href={capacityHref}>{c.edit}</Cta>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))
              : demo.services.map((group) => (
                  <li key={group.id} className="provider-service-group">
                    <span><strong>{providerServiceDomainLabel(group.domain, locale)}</strong></span>
                    <ul>
                      {group.items.map((item) => (
                        <li key={item.id}>
                          <span><strong>{item.title}</strong><small>{item.path}</small></span>
                          <Cta href={capacityHref}>{c.edit}</Cta>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
          </ul>
          )}
        </article>
        <article className="client-card">
          <header><h2>{c.capacity}</h2></header>
          <p>{c.capacityLead}</p>
          <ul className="client-feed provider-capacity-feed">
            <li>
              <span>
                <strong>{c.availability}</strong>
                <small className="provider-capacity-status" data-open={/ouvert|مفتوح/i.test(capacityLead) ? "true" : undefined}>
                  <i aria-hidden />
                  {capacityLead}
                </small>
              </span>
              <Cta href={capacityHref}>{c.refresh}</Cta>
            </li>
            <li><span><strong>{c.zones}</strong><small role={noRegion ? "alert" : undefined}>{zonesLead}</small></span><Cta href={`/${locale}/sous-traitant/qualification${query}#zones`}>{noRegion ? (locale==="ar"?"التصريح بجهاتي":"Déclarer mes régions") : c.refresh}</Cta></li>
            <li><span><strong>{c.modalities}</strong><small>{modalitiesLead}</small></span><Cta href={capacityHref}>{c.refresh}</Cta></li>
            <li><span><strong>{c.delays}</strong><small>{delayLead}</small></span><Cta href={capacityHref}>{c.refresh}</Cta></li>
            <li><span><strong>{c.capacityByService}</strong><small>{capacityByServiceLead}</small></span><Cta href={capacityHref}>{c.refresh}</Cta></li>
          </ul>
          <p className="client-access-note">{c.publicNote}</p>
        </article>
      </section>
      <article className="client-card">
        <header><h2>{c.skills}</h2></header>
        <p>{c.skillsLead}</p>
        {skillOptions.length === 0 ? <p role="status">{c.svcEmpty}</p> : (
        <ul className="client-feed">
          {skillOptions.map((item) => (
            <li key={item.id}><span><strong>{item.title}</strong></span><Cta href={item.href} soft>{c.addSkill}</Cta></li>
          ))}
        </ul>
        )}
      </article>
        </div>
      </div>
    </main>
  );
}


/** A list with nothing in it and no filter applied: one sentence and one way forward, no table. */
function unfilteredEmpty(list: readonly unknown[], current: string, query: string): boolean {
  return list.length === 0 && current === "all" && !new URLSearchParams(query.replace(/^\?/u, "")).get("q");
}

function ProviderEmptyPage({ text, href, label }: { text: string; href: string; label: string }) {
  return (
    <main className="client-page">
      <section className="client-card provider-empty">
        <p role="status">{text}</p>
        <Link href={href} className="client-ghost-link">{label}</Link>
      </section>
    </main>
  );
}

export function ConsultationsBoard({ locale, query, rows, empty, tab }: { locale: Locale; query: string; rows?: readonly ProviderListRow[]; empty?: string; tab?: string | undefined }) {
  const c = providerCopy(locale);
  const demo = demoProviderSpaces(locale, query);
  const list = rows ?? (canApplyProviderSpaceDemo() ? demo.consultRows : []);
  const current = tab || "all";
  if (unfilteredEmpty(list, current, query)) return <ProviderEmptyPage text={empty ?? (locale === "ar" ? "لا يوجد طلب حاليا. تصلكم الطلبات حسب خدماتكم وجهاتكم وتوفركم." : "Aucune demande pour le moment. Les demandes arrivent selon vos services, vos régions et votre disponibilité.")} href={`/${locale}/sous-traitant/services${query}`} label={locale === "ar" ? "التحقق من خدماتي" : "Vérifier mes services"} />;
  return (
    <main className="client-page">
      <section className="client-board client-board-compare">
        <article className="client-card">
          <header>
            <SearchForm locale={locale} path="consultations" query={query} label={c.searchConsult} />
            <nav className="client-tabs" aria-label={c.consultTitle}>
              <TabLink href={`/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: undefined })}`} current={current === "all"}>{c.all}</TabLink>
              <TabLink href={`/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "answer" })}`} current={current === "answer"}>{c.toAnswer}</TabLink>
              <TabLink href={`/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "preparing" })}`} current={current === "preparing"}>{c.preparing}</TabLink>
              <TabLink href={`/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "done" })}`} current={current === "done"}>{c.done}</TabLink>
            </nav>
          </header>
          <div className="client-table-wrap" id="consultations" role="region" aria-label={c.consultTitle} tabIndex={0}>
            <table className="client-space-table">
              <thead><tr><th>{c.consultation}</th><th>{c.scope}</th><th>{c.deadline}</th><th>{c.status}</th><th>{c.action}</th></tr></thead>
              <tbody>
                {list.length === 0 ? (
                  <tr><td colSpan={5}><p role="status">{empty ?? (locale === "ar" ? "لا يوجد طلب حاليا. تصلكم الطلبات حسب خدماتكم ومناطقكم." : "Aucune demande pour le moment. Les demandes arrivent selon vos services et vos zones.")}</p>{empty ? null : <Link href={`/${locale}/sous-traitant/services${query}`} className="client-text-link">{locale === "ar" ? "التحقق من خدماتي" : "Vérifier mes services"} →</Link>}</td></tr>
                ) : list.map((row) => (
                  <tr key={row.id}>
                    <td>{row.title}</td>
                    <td>{row.scope}</td>
                    <td>{row.deadline}</td>
                    <td><span className="client-status-chip" data-tone={row.tone}>{row.status}</span></td>
                    <td><Cta href={row.href}>{c.openFolder}</Cta></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
        <article className="client-card">
          <header><h2>{c.beforeReply}</h2></header>
          <p>{c.beforeReplyLead}</p>
          <ul className="client-feed">
            <li><span><strong>{c.objective}</strong><small>{locale === "ar" ? "سياق الاستشارة وعناصرها" : "Le contexte et les éléments attendus de la consultation"}</small></span></li>
            <li><span><strong>{c.deliverables}</strong><small>{locale === "ar" ? "قائمة التسليمات المطلوبة" : "La liste des livrables demandés"}</small></span></li>
            <li><span><strong>{c.constraints}</strong><small>{locale === "ar" ? "القيود التقنية والتنظيمية" : "Les contraintes techniques, organisationnelles ou réglementaires"}</small></span></li>
            <li><span><strong>{c.allowedPieces}</strong><small>{locale === "ar" ? "أنواع الوثائق التي يمكن تقديمها" : "Les types de documents que vous pouvez fournir"}</small></span></li>
            <li><span><strong>{c.delay}</strong><small>{locale === "ar" ? "الأجل المتاح لردكم" : "Le délai dont vous disposez pour votre réponse"}</small></span></li>
          </ul>
          <p className="client-access-note">{c.consultPrivacy}</p>
        </article>
      </section>
      <section className="client-board">
        <article className="client-card">
          <header><h2>{c.prepare}</h2></header>
          <p>{c.prepareLead}</p>
          <ol className="client-journey">
            <li data-state="current"><span><JourneyGlyph index={0} /></span><small>1. {c.stepNeed}<em>{c.stepNeedLead}</em></small></li>
            <li data-state="todo"><span><JourneyGlyph index={1} /></span><small>2. {c.stepScope}<em>{c.stepScopeLead}</em></small></li>
            <li data-state="todo"><span><JourneyGlyph index={2} /></span><small>3. {c.stepQuote}<em>{c.stepQuoteLead}</em></small></li>
          </ol>
        </article>
        <article className="client-card">
          <header><h2>{c.linkedQ}</h2></header>
          <p>{c.linkedQLead}</p>
          <Cta href={`/${locale}/sous-traitant/messages${query}`} soft>{c.ask}</Cta>
        </article>
      </section>
    </main>
  );
}

export function QuotesBoard({ locale, query, rows, empty, tab }: { locale: Locale; query: string; rows?: readonly ProviderListRow[]; empty?: string; tab?: string | undefined }) {
  const c = providerCopy(locale);
  const demo = demoProviderSpaces(locale, query);
  const list = rows ?? (canApplyProviderSpaceDemo() ? demo.quotes : []);
  const current = tab || "all";
  if (unfilteredEmpty(list, current, query)) return <ProviderEmptyPage text={empty ?? (locale === "ar" ? "لا عرض بعد. أجيبوا عن طلب لإعداد أول عرض." : "Pas encore de devis. Répondez à une demande pour préparer votre premier devis.")} href={`/${locale}/sous-traitant/consultations${query}`} label={locale === "ar" ? "عرض الطلبات" : "Voir les demandes"} />;
  return (
    <main className="client-page">
      <section className="client-board client-board-compare">
        <article className="client-card">
          <header>
            <h2>{c.proposals}</h2>
            <p className="client-access-note">{locale === "ar" ? "تتبعوا عروضكم مثل مسار ترشيحات: مسودات، إرسال، مراجعة ونتيجة." : "Suivez vos devis comme un parcours de candidatures : brouillons, envoi, révision et issue."}</p>
            <div className="client-table-tools">
              <SearchForm locale={locale} path="devis" query={query} label={c.searchQuote} />
              <nav className="client-tabs" aria-label={c.proposals}>
                <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: undefined })}`} current={current === "all"}>{c.all}</TabLink>
                <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "drafts" })}`} current={current === "drafts"}>{c.drafts}</TabLink>
                <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "submit" })}`} current={current === "submit"}>{c.toSubmit}</TabLink>
                <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "submitted" })}`} current={current === "submitted"}>{c.submitted}</TabLink>
                <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "revise" })}`} current={current === "revise"}>{c.toRevise}</TabLink>
                <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "finished" })}`} current={current === "finished"}>{c.finished}</TabLink>
              </nav>
            </div>
          </header>
          <div className="client-table-wrap" id="devis" role="region" aria-label={c.proposals} tabIndex={0}>
            <table className="client-space-table">
              <thead><tr><th>{c.consultation}</th><th>{c.scope}</th><th>{c.status}</th><th>{c.nextAction}</th><th>{c.action}</th></tr></thead>
              <tbody>
                {list.length === 0 ? (
                  <tr><td colSpan={5}><p role="status">{empty ?? (locale === "ar" ? "لا يوجد عرض بعد. ردوا على طلب لإعداد أول عرض." : "Pas encore de devis. Répondez à une demande pour préparer votre premier devis.")}</p>{empty ? null : <Link href={`/${locale}/sous-traitant/consultations${query}`} className="client-text-link">{locale === "ar" ? "عرض الطلبات" : "Voir les demandes"} →</Link>}</td></tr>
                ) : list.map((row) => (
                  <tr key={row.id}>
                    <td>{row.title}</td>
                    <td>{row.scope}</td>
                    <td><span className="client-status-chip" data-tone={row.tone}>{row.status}</span></td>
                    <td>{row.next}</td>
                    <td><Cta href={row.href}>{(row as { action?: string }).action ?? c.open}</Cta></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
        <article className="client-card">
          <header><h2>{c.structured}</h2></header>
          <p>{c.structuredLead}</p>
          <ol className="client-feed">
            {[{ t: c.s1, d: c.s1lead }, { t: c.s2, d: c.s2lead }, { t: c.s3, d: c.s3lead }, { t: c.s4, d: c.s4lead }, { t: c.s5, d: c.s5lead }].map((step, index) => (
              <li key={step.t}><span className="client-num">{index + 1}</span><span><strong>{step.t}</strong><small>{step.d}</small></span></li>
            ))}
          </ol>
          <Cta href={`/${locale}/sous-traitant/devis/nouveau${query}`} soft><Plus className="size-4" aria-hidden />{c.createQuote}</Cta>
        </article>
      </section>
      <article className="client-card">
        <header><h2>{c.beforeSubmit}</h2></header>
        <p>{c.beforeSubmitLead}</p>
        <ul className="client-feed">
          <li><span>{c.chk1}</span></li>
          <li><span>{c.chk2}</span></li>
          <li><span>{c.chk3}</span></li>
        </ul>
        <p>{c.taxNote}</p>
        <p className="client-access-note">{c.draftNote}</p>
      </article>
    </main>
  );
}

export function ProviderMissionsBoard({ locale, query, rows }: { locale: Locale; query: string; rows?: readonly ProviderListRow[] }) {
  const c = providerCopy(locale);
  const demo = demoProviderSpaces(locale, query);
  const list = rows ?? (canApplyProviderSpaceDemo() ? demo.missions : []);
  const ar = locale === "ar";
  const searching = new URLSearchParams(query).has("q");
  if (list.length === 0 && !searching) {
    return (
      <main className="client-page">
        <article className="client-card provider-empty" aria-labelledby="provider-missions-empty">
          <h2 id="provider-missions-empty">{ar ? "لا توجد مهمة جارية بعد" : "Pas encore de mission"}</h2>
          <p>{ar ? "تبدأ المهمة عندما يقبل عميل عرضكم ويوقع العقد. ردوا على طلب للحصول على أول مهمة." : "Une mission commence quand un client accepte votre devis et signe le contrat. Répondez à une demande pour obtenir votre première mission."}</p>
          <Link href={`/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "answer" })}`} className="client-cta">{ar ? "عرض الطلبات" : "Voir les demandes"} →</Link>
        </article>
      </main>
    );
  }
  return (
    <main className="client-page">
      <article className="client-card">
        <header className="client-priority-head">
          <h2>{c.currentMissions}</h2>
          <div className="client-table-tools">
            <SearchForm locale={locale} path="missions" query={query} label={ar ? "البحث عن مهمة" : "Rechercher une mission"} />
          </div>
        </header>
        {list.length === 0 ? (
          <p role="status">{ar ? "لا توجد مهمة مطابقة لهذا البحث." : "Aucune mission ne correspond à cette recherche."}</p>
        ) : (
        <div className="client-table-wrap" role="region" aria-label={ar ? "المهام" : "Missions"} tabIndex={0}>
          <table className="client-space-table provider-stack-table">
            <thead>
              <tr>
                <th scope="col">{ar ? "المهمة" : "Mission"}</th>
                <th scope="col">{ar ? "المرحلة القادمة" : "Prochain jalon"}</th>
                <th scope="col">{ar ? "منجزات للتسليم" : "Livrables à remettre"}</th>
                <th scope="col">{c.stage}</th>
                <th scope="col"><span className="sr-only">{c.action}</span></th>
              </tr>
            </thead>
            <tbody>
              {list.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.title}</th>
                  <td data-label={ar ? "المرحلة القادمة" : "Prochain jalon"}>{row.next}</td>
                  <td dir="ltr" data-label={ar ? "منجزات للتسليم" : "Livrables à remettre"}>{"pendingDeliverables" in row && row.pendingDeliverables !== undefined ? row.pendingDeliverables : "—"}</td>
                  <td data-label={c.stage}><span className="client-status-chip" data-tone={row.tone}>{row.status}</span></td>
                  <td><Cta href={row.href}>{(row as { action?: string }).action ?? c.open}</Cta></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </article>
      {list.length > 0 ? (
        <details className="client-card provider-help">
          <summary>{ar ? "كيف أغيّر نطاق مهمة؟" : "Comment modifier le périmètre d’une mission ?"}</summary>
          <p>{c.amendmentsLead}</p>
          <Link href={`/${locale}/sous-traitant/contrats${query}`} className="client-text-link">{ar ? "العقود والملاحق" : "Contrats et avenants"}</Link>
        </details>
      ) : null}
    </main>
  );
}

function documentTone(status: string): "mint" | "peach" | "violet" {
  if (status === "VERIFIED" || status === "APPROVED" || status === "ACTIVE") return "mint";
  if (status === "EXPIRED" || status === "INVALID" || status === "REJECTED") return "peach";
  return "violet";
}

export function ProviderDocumentsBoard({
  locale,
  query,
  documents,
  loadError = false,
  search = "",
  view = "all",
  page=1,
  hasMore=false,
}: {
  locale: Locale;
  query: string;
  documents?: readonly ProviderDocument[];
  loadError?: boolean;
  search?: string;
  view?: "all" | "qualification";
  page?:number|undefined;
  hasMore?:boolean|undefined;
}) {
  const c = providerCopy(locale);
  const qualifyHref = `/${locale}/sous-traitant/qualification${query}#documents`;
  const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  const organizationId = params.get("organizationId");
  const tabHref = (next: "all" | "qualification") => {
    const nextParams = new URLSearchParams(params);
    if (next === "all") nextParams.delete("vue");
    else nextParams.set("vue", next);
    if (search.trim()) nextParams.set("q", search.trim());
    else nextParams.delete("q");
    const qs = nextParams.toString();
    return `/${locale}/sous-traitant/documents${qs ? `?${qs}` : ""}`;
  };
  const pageHref=(next:number)=>{const p=new URLSearchParams(params);p.set("page",String(next));if(search.trim())p.set("q",search.trim());if(view!=="all")p.set("vue",view);return `/${locale}/sous-traitant/documents?${p}`;};
  const needle = search.trim().toLocaleLowerCase();
  const rows = (documents ?? []).filter((document) => {
    if (view === "qualification" && !/LEGAL|FISCAL|INSURANCE|CERTIFICATION|LICENSE|ACCREDITATION|QUALIF|COMPLIANCE|IDENTITY/i.test(document.kind)) return false;
    if (!needle) return true;
    return `${document.code} ${document.kind} ${document.status}`.toLocaleLowerCase().includes(needle);
  });
  const renew = (documents ?? []).filter((document) => document.expiresOn);
  return (
    <main className="client-page">
      <section className="client-board client-board-compare">
        <article className="client-card">
          <header>
            <nav className="client-tabs" aria-label={c.docsTitle}>
              <Link href={tabHref("all")} aria-current={view === "all" ? "page" : undefined}>{c.all}</Link>
              <Link href={tabHref("qualification")} aria-current={view === "qualification" ? "page" : undefined}>{c.qualification}</Link>
            </nav>
            <form className="client-top-search" action={`/${locale}/sous-traitant/documents`} method="get">
              {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
              {view === "qualification" ? <input type="hidden" name="vue" value="qualification" /> : null}
              <Search className="size-4" aria-hidden />
              <label className="sr-only" htmlFor="provider-doc-search">{c.searchDoc}</label>
              <input id="provider-doc-search" name="q" defaultValue={search} placeholder={c.searchDoc} />
            </form>
          </header>
          <div className="client-table-tools">
            <p className="admin-result-count" role="status">
              {loadError
                ? c.docsLoadError
                : locale === "ar"
                  ? `${rows.length} وثيقة`
                  : `${rows.length} document${rows.length > 1 ? "s" : ""}`}
            </p>
            <nav aria-label={locale === "ar" ? "صفحات الوثائق" : "Pages des documents"}>
              {page > 1 ? (
                <Link href={pageHref(page - 1)} className="client-ghost-link">
                  {locale === "ar" ? "السابق" : "Précédente"}
                </Link>
              ) : null}{" "}
              {page > 1 || hasMore ? (
                <span>
                  {locale === "ar" ? "الصفحة" : "Page"} {page}
                </span>
              ) : null}{" "}
              {hasMore ? (
                <Link href={pageHref(page + 1)} className="client-ghost-link">
                  {locale === "ar" ? "التالي" : "Suivante"}
                </Link>
              ) : null}
            </nav>
          </div>
          {loadError ? <p role="alert">{c.docsLoadError}</p> : null}
          {!loadError && rows.length === 0 ? (
            <div role="status" className="admin-empty-card">
              <p>{needle || view !== "all" ? (locale === "ar" ? "لا نتيجة لهذه التصفية." : "Aucun résultat pour ces filtres.") : c.docsEmpty}</p>
              {needle || view !== "all" ? (
                <Link href={tabHref("all")} className="client-text-link">
                  {locale === "ar" ? "إعادة ضبط التصفية" : "Réinitialiser les filtres"}
                </Link>
              ) : null}
            </div>
          ) : null}
          {rows.length > 0 ? (
          <div className="client-table-wrap" id="docs" role="region" aria-label={locale === "ar" ? "الوثائق" : "Documents"} tabIndex={0}>
            <table className="client-space-table">
              <thead><tr><th>{c.document}</th><th>{c.usage}</th><th>{locale === "ar" ? "الاستحقاق" : "Échéance"}</th><th>{c.status}</th><th>{c.access}</th><th>{c.action}</th></tr></thead>
              <tbody>
                {rows.map((document) => (
                  <tr key={document.id}>
                    <td><Link className="client-text-link" href={`/${locale}/sous-traitant/documents/${document.id}${query}`}>{document.code} · v{document.version}</Link></td>
                    <td>{getProviderStatusLabel(locale,document.kind)}</td>
                    <td>{document.expiresOn ? <time dateTime={document.expiresOn} dir="ltr">{document.expiresOn}</time> : (locale === "ar" ? "—" : "—")}</td>
                    <td><span className="client-status-chip" data-tone={documentTone(document.status)}>{getProviderStatusLabel(locale, document.status)}</span>{document.status === "REJECTED" && document.rejectionReason ? <small className="provider-doc-reason">{locale === "ar" ? "سبب الرفض: " : "Motif : "}{document.rejectionReason}</small> : null}</td>
                    <td>{c.docsPrivate}</td>
                    <td>{document.scanStatus === "CLEAN" ? <a href={`/api/provider/documents/${document.id}`} className="client-ghost-link">{c.open}</a> : <span role="status">{document.scanStatus === "PENDING" ? (locale === "ar" ? "الفحص جارٍ" : "Analyse en attente") : (locale === "ar" ? "في الحجر" : "En quarantaine")}</span>} <Cta href={qualifyHref}>{c.replace}</Cta></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          ) : null}
        </article>
        <div className="client-stack">
          <article className="client-card">
            <header><h2>{c.renew}</h2></header>
            <p>{c.renewLead}</p>
            {renew.length === 0 ? <p>{c.docsNoneRenew}</p> : (
            <ul className="client-feed">
              {renew.map((item) => (
                <li key={item.id}><span>{item.code}<small dir="ltr">{item.expiresOn}</small></span><Cta href={qualifyHref} soft>{c.add}</Cta></li>
              ))}
            </ul>
            )}
          </article>
          <article className="client-card">
            <header><h2>{c.accessConf}</h2></header>
            <p>{c.accessConfLead}</p>
            <p>{c.youControl}</p>
          </article>
        </div>
      </section>
      <article className="client-card">
        <header><h2>{c.addFromComputer}</h2></header>
        <p>{c.docFormats}</p>
        <Cta href={qualifyHref}>{c.addPiece}</Cta>
      </article>
    </main>
  );
}

export function BillingBoard({ locale, query, dashboard }: { locale: Locale; query: string; dashboard?: BillingDashboard | null }) {
  const c = providerCopy(locale);
  const demo = demoProviderSpaces(locale, query);
  const live = dashboard !== undefined || !canApplyProviderSpaceDemo();
  const hasInvoices = Boolean(live && dashboard && dashboard.invoices.length > 0);
  const hasPayments = Boolean(live && dashboard && (dashboard.payments.length > 0 || dashboard.allocations.length > 0));
  // Nothing billed and nothing paid yet: the overview above already says so; no empty list, checklist or reconciliation block.
  if (live && dashboard && !hasInvoices && !hasPayments) return null;
  return (
    <main className="client-page">
      <section className="client-space-kpis">
        <Link href={`/${locale}/sous-traitant/facturation/pre-releve${query}`} className="client-card client-insight"><span className="client-feed-icon" data-tone="violet"><FileText className="size-4" aria-hidden /></span><div><h3>{c.toPrepare}</h3><p>{c.toPrepareLead}</p></div><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>
        <Link href={`/${locale}/sous-traitant/facturation/factures-matricia${query}`} className="client-card client-insight"><span className="client-feed-icon" data-tone="peach"><FileText className="size-4" aria-hidden /></span><div><h3>{c.toSend}</h3><p>{c.toSendLead}</p></div><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>
        <Link href={`/${locale}/sous-traitant/facturation/echeancier${query}`} className="client-card client-insight"><span className="client-feed-icon" data-tone="mint"><FileText className="size-4" aria-hidden /></span><div><h3>{c.toFollow}</h3><p>{c.toFollowLead}</p></div><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>
      </section>
      <section className="client-board client-board-compare">
        <article className="client-card">
          <header><h2>{c.finDocs}</h2></header>
          {live && !hasInvoices ? <p role="status">{c.finEmptyInvoices}</p> : (
          <table className="client-space-table">
            <thead><tr><th>{c.document}</th><th>{c.linkedMission}</th><th>{c.status}</th><th>{c.nextAction}</th><th>{c.action}</th></tr></thead>
            <tbody>
              {(live && dashboard ? dashboard.invoices.map((row) => ({ id: row.id, title: row.number, mission: formatBillingDate(row.dueOn, locale), tone: "sky" as const, status: workflowStatusLabel(row.paymentStatus, locale), next: row.outstandingMinor === "0" ? "—" : formatBillingDate(row.dueOn, locale), action: c.seeDetail })) : demo.invoices).map((row) => (
                <tr key={row.id}>
                  <td>{row.title}</td>
                  <td>{row.mission}</td>
                  <td><span className="client-status-chip" data-tone={row.tone}>{row.status}</span></td>
                  <td>{row.next}</td>
                  <td><Cta href={`/${locale}/sous-traitant/facturation/${row.id}${query}`}>{row.action}</Cta></td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
        </article>
        <article className="client-card">
          <header><h2>{c.beforeSend}</h2></header>
          <p>{c.beforeSendLead}</p>
          <ul className="client-feed">
            <li><span><strong>{c.b1}</strong><small>{c.b1lead}</small></span></li>
            <li><span><strong>{c.b2}</strong><small>{c.b2lead}</small></span></li>
            <li><span><strong>{c.b3}</strong><small>{c.b3lead}</small></span></li>
          </ul>
          <p className="client-access-note">{c.moneyNote}</p>
        </article>
      </section>
      <article className="client-card">
        <header className="client-priority-head"><h2>{c.reconcil}</h2><Cta href={`/${locale}/sous-traitant/facturation/commissions${query}`}>{c.seeDetail}</Cta></header>
        <p>{c.reconcilLead}</p>
        {live && !hasPayments ? <p role="status">{c.finEmptyPayments}</p> : (
        <table className="client-space-table">
          <thead><tr><th>{c.document}</th><th>{c.linkedMission}</th><th>{c.recStatus}</th><th>{c.payStatus}</th><th>{c.nextAction}</th></tr></thead>
          <tbody>
            {(live && dashboard ? dashboard.payments.map((row) => ({ id: row.id, title: row.reference, mission: formatBillingDate(row.paidOn, locale), rec: formatMinor(row.allocatedMinor, row.currency, locale), pay: formatMinor(row.unallocatedMinor, row.currency, locale), next: formatBillingDate(row.paidOn, locale) })) : demo.reconcil).map((row) => (
              <tr key={row.id}>
                <td>{row.title}</td>
                <td>{row.mission}</td>
                <td>{row.rec}</td>
                <td>{row.pay}</td>
                <td>{row.next}</td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
        {(hasInvoices || hasPayments) ? <p className="client-access-note">{c.finFoot}</p> : null}
      </article>
    </main>
  );
}

export function ReputationBoard({ locale, query, dashboard }: { locale: Locale; query: string; dashboard?: ProviderReputationDashboard | null }) {
  const c = providerCopy(locale);
  const demo = demoProviderSpaces(locale, query);
  const live = dashboard !== undefined || !canApplyProviderSpaceDemo();
  const reviews = live
    ? (dashboard?.feedback ?? []).map((item, index) => ({
        id: `${item.publishedAt}-${index}`,
        title: locale === "ar" ? (item.axes[0]?.messageAr ?? c.received) : (item.axes[0]?.messageFr ?? c.received),
        status: `${item.rankingPosition}/${item.rankedQuoteCount}`,
        action: "detail" as const,
      }))
    : demo.reviews;
  const badges = live
    ? (dashboard?.badges ?? []).filter((badge) => badge.decision === "PUBLISHED").map((badge) => ({
        id: badge.evaluationId,
        title: locale === "ar" ? badge.labelAr : badge.labelFr,
        detail: badge.rationale ?? badge.code,
      }))
    : demo.badges;
  return (
    <main className="client-page">
      <article className="client-card">
        <header><h2>{c.howReviews}</h2></header>
        <p>{c.howReviewsLead}</p>
        <ol className="client-journey">
          <li data-state="done"><span><JourneyGlyph index={0} /></span><small>{c.stepClosed}</small></li>
          <li data-state="current"><span><JourneyGlyph index={1} /></span><small>{c.stepAsked}</small></li>
          <li data-state="todo"><span><JourneyGlyph index={2} /></span><small>{c.stepChecked}</small></li>
          <li data-state="todo"><span><JourneyGlyph index={3} /></span><small>{c.stepVisible}</small></li>
        </ol>
      </article>
      <section className="client-board client-board-compare">
        <article className="client-card" id="retours">
          <header className="client-priority-head">
            <div>
              <h2>{c.received}</h2>
              <p>{c.receivedLead}</p>
            </div>
          </header>
          {reviews.length === 0 && live ? <p role="status">{c.reviewsEmpty}</p> : (
          <ul className="client-feed">
            {reviews.map((row) => (
              <li key={row.id}>
                <span><strong>{row.title}</strong><small>{row.status}</small></span>
                <Cta href={row.action === "reply" ? `/${locale}/sous-traitant/messages${query}` : `/${locale}/sous-traitant/reputation${query}#retours`} soft={row.action === "reply"}>{row.action === "reply" ? c.reply : c.seeDetail}</Cta>
              </li>
            ))}
          </ul>
          )}
        </article>
        <article className="client-card" id="badges">
          <header><h2>{c.badges}</h2></header>
          <p>{c.badgesLead}</p>
          <ul className="provider-badge-grid">
            {badges.map((badge) => (
              <li key={badge.id} className="provider-badge-card"><span><strong>{badge.title}</strong><small>{badge.detail}</small></span></li>
            ))}
          </ul>
          <p className="client-access-note">{c.badgesNote}</p>
        </article>
      </section>
      <article className="client-card">
        <header><h2>{c.improve}</h2></header>
        <p>{c.improveLead}</p>
        <section className="client-space-kpis provider-improve">
          <Link href={`/${locale}/sous-traitant/documents${query}`} className="client-insight client-card"><div className="grid gap-1"><strong>{c.addMissing}</strong><small>{c.addMissingLead}</small></div><em className="client-text-link shrink-0 not-italic">{c.addPiece}</em></Link>
          <Link href={`/${locale}/sous-traitant/services${query}`} className="client-insight client-card"><div className="grid gap-1"><strong>{c.updateCapacity}</strong><small>{c.updateCapacityLead}</small></div><em className="client-text-link shrink-0 not-italic">{c.refresh}</em></Link>
          <Link href={`/${locale}/sous-traitant/missions${query}`} className="client-insight client-card"><div className="grid gap-1"><strong>{c.soigner}</strong><small>{c.soignerLead}</small></div><em className="client-text-link shrink-0 not-italic">{c.seeTips}</em></Link>
        </section>
        <p className="client-access-note">{c.reviewsFoot}</p>
      </article>
    </main>
  );
}
