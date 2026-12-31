import Link from "@/modules/shared/ui/intent-link";
import { BadgeCheck, BriefcaseBusiness, CheckSquare, ClipboardList, FileText, FolderOpen, PenLine, Star, UserRound, Wrench, type LucideIcon } from "lucide-react";
import type { ProviderHomeSnapshot } from "@/modules/provider/data/home/repository";
import { buildHomeAdvice } from "@/modules/provider/data/home/advice";
import { providerHomeCopy } from "@/modules/provider/data/home/home-copy";
import { providerJourney, type ProviderJourneyStepId } from "@/modules/provider/data/home/journey";
import { providerObjectiveStatus, providerRestriction } from "@/modules/provider/data/home/page-objective";
import { resolveProviderHomeView, type ProviderHomeView } from "@/modules/provider/data/home/stage";
import { pickProviderTreatItems, toProviderPriorityRows, type ProviderHomeCounts, type ProviderPrioritySituation } from "@/modules/provider/data/home/view-model";
import { providerSearchQuery } from "@/modules/provider/data/spaces/list-rows";
import { AvailabilitySwitch } from "@/modules/provider/screens/home/availability-switch";
import { ProviderHomeAdvice, ProviderHomeMatricia, ProviderHomeRestricted, ProviderHomeUnlocks } from "@/modules/provider/screens/home/home-sections";
import { objectiveFacts } from "@/modules/provider/screens/home/page-objective";
import { QualificationOverview } from "@/modules/provider/screens/qualification/qualification-overview";
import type { UserActionItem } from "@/modules/shared/lib/action-center/model";
import { organizationDisplayLabel } from "@/modules/shared/lib/directory-presentation";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { HomeActionTiles, HomeCard, HomeGo, HomeHello, HomeJourney, HomeRows, HomeScoreRing, HomeStatTiles, type HomeTone } from "@/modules/shared/ui/home/home-parts";
import { HomeProgressChart } from "@/modules/shared/ui/home/home-progress-chart";

type LoadedSnapshot = Extract<ProviderHomeSnapshot, { status: "success" }>;
type Section = { locale: Locale; query: string; snapshot: LoadedSnapshot };

const SITUATIONS: Record<ProviderPrioritySituation, { tone: HomeTone; Icon: LucideIcon }> = {
  CONSULTATION: { tone: "violet", Icon: ClipboardList },
  QUOTE_DUE: { tone: "peach", Icon: PenLine },
  QUOTE_DRAFT: { tone: "peach", Icon: PenLine },
  MESSAGE: { tone: "violet", Icon: FileText },
  CONTRACT: { tone: "violet", Icon: FileText },
  MILESTONE: { tone: "mint", Icon: CheckSquare },
  DELIVERABLE_REJECTED: { tone: "coral", Icon: Wrench },
  DOCUMENT: { tone: "mint", Icon: FolderOpen },
  INVOICE: { tone: "coral", Icon: FileText },
  GENERIC: { tone: "violet", Icon: FileText },
};

const STEPS: Record<ProviderJourneyStepId, { Icon: LucideIcon; path: string }> = {
  profile: { Icon: UserRound, path: "entreprise" },
  qualification: { Icon: BadgeCheck, path: "qualification" },
  opportunities: { Icon: FolderOpen, path: "consultations" },
  quotes: { Icon: PenLine, path: "devis" },
  missions: { Icon: BriefcaseBusiness, path: "missions" },
  reputation: { Icon: Star, path: "reputation" },
};

const UNREAD: ProviderHomeCounts = { consultationsDue: null, quotesInProgress: null, activeMissions: null, deliverablesDue: null, invoicesOutstanding: null };

/** One page lists a single kind of action; mixed actions have no common list to open. */
function treatListHref(situations: readonly ProviderPrioritySituation[], locale: Locale, query: string): string | null {
  const base = `/${locale}/sous-traitant`;
  if (situations.every((item) => item === "CONSULTATION")) return `${base}/consultations${providerSearchQuery(query, { tab: "answer" })}`;
  if (situations.every((item) => item === "QUOTE_DUE" || item === "QUOTE_DRAFT")) return `${base}/devis${providerSearchQuery(query, { tab: "drafts" })}`;
  if (situations.every((item) => item === "MILESTONE" || item === "DELIVERABLE_REJECTED")) return `${base}/missions${query}`;
  return null;
}

const TREAT_TILES = 4;

/** « Avant le 8 janvier », the same wording for an action and for a request to answer. */
function beforeLabel(dueAt: string | null | undefined, locale: Locale): string | null {
  if (!dueAt || Number.isNaN(Date.parse(dueAt))) return null;
  return providerHomeCopy[locale].before(casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { day: "numeric", month: "long" }).format(new Date(dueAt)));
}

function TreatCard({ locale, query, items }: { locale: Locale; query: string; items: readonly UserActionItem[] }) {
  const t = providerHomeCopy[locale];
  // The provider's own company name would only repeat itself on every card.
  const all = toProviderPriorityRows(pickProviderTreatItems(items, items.length).map((item) => ({ ...item, organizationName: null })), locale, query);
  const rows = all.slice(0, TREAT_TILES), others = all.slice(TREAT_TILES);
  const href = treatListHref(all.map((row) => row.situation), locale, query);
  return (
    <HomeCard id="provider-treat-now" className="client-ov-treat" title={t.treat} lead={t.treatLead} aside={href ? <Link href={href} className="client-text-link">{t.seeAll}<HomeGo /></Link> : <small>{t.actions(items.length)}</small>}>
      <HomeActionTiles
        tiles={rows.map((row) => ({
          ...SITUATIONS[row.situation],
          id: row.id,
          badge: t.badge[row.situation],
          title: row.nextAction,
          detail: row.dossier,
          note: beforeLabel(row.dueAt, locale),
          href: row.href,
        }))}
      />
      {/* Mixed actions have no common page: the ones without a tile open here. */}
      {others.length && !href ? (
        <details className="client-ov-more">
          <summary>{t.otherActions(others.length)}</summary>
          <HomeRows rows={others.map((row) => ({ ...SITUATIONS[row.situation], id: row.id, title: row.nextAction, detail: [row.dossier, beforeLabel(row.dueAt, locale)].filter(Boolean).join(" · "), badge: t.badge[row.situation], href: row.href }))} />
        </details>
      ) : null}
    </HomeCard>
  );
}

function JourneyCard({ locale, query, snapshot }: Section) {
  const t = providerHomeCopy[locale];
  const activity = snapshot.activity;
  const last = (values: readonly number[]) => values.at(-1) ?? 0;
  const steps = providerJourney({
    qualification: snapshot.qualification ?? null,
    acceptedServices: snapshot.acceptedServices ?? null,
    counts: snapshot.counts,
    totals: activity?.status === "ready" ? { requests: last(activity.requests), offers: last(activity.offers), missions: last(activity.missions) } : null,
    publishedFeedback: snapshot.reputation.published,
  });
  return (
    <HomeCard id="provider-home-journey" className="client-ov-path" title={t.journey} lead={t.journeyLead} aside={<Link href={`/${locale}/sous-traitant/entreprise${query}`} className="client-text-link">{t.profile}<HomeGo /></Link>}>
      <HomeJourney
        label={t.journey}
        stateLabels={t.states}
        steps={steps.map((step) => ({
          id: step.id,
          state: step.state,
          Icon: STEPS[step.id].Icon,
          label: t.steps[step.id],
          detail: step.state === "upcoming" ? t.upcoming : step.value === null ? t.stepDone : t.stepValue[step.id](step.value),
          href: `/${locale}/sous-traitant/${STEPS[step.id].path}${query}`,
        }))}
      />
    </HomeCard>
  );
}

function ConsultationsCard({ locale, query, snapshot }: Section) {
  const t = providerHomeCopy[locale];
  return (
    <HomeCard id="provider-home-consultations" className="client-ov-list" title={t.consultations} lead={t.consultationsLead} aside={<Link href={`/${locale}/sous-traitant/consultations${query}`} className="client-text-link">{t.seeAll}<HomeGo /></Link>}>
      {snapshot.consultations.length
        ? <HomeRows rows={snapshot.consultations.map((row) => ({ id: row.id, tone: "violet", Icon: ClipboardList, title: row.title, detail: [row.region, beforeLabel(row.answerBy, locale)].filter(Boolean).join(" · "), badge: row.status, href: row.href }))} />
        : <p>{t.consultationsEmpty}</p>}
    </HomeCard>
  );
}

function CapacityCard({ locale, query, snapshot, availabilityKey }: Section & { availabilityKey: string | undefined }) {
  const t = providerHomeCopy[locale];
  const href = `/${locale}/sous-traitant/qualification${query}#capacite`;
  const known = (value: string) => (value && value !== "—" ? value : t.unset);
  return (
    <HomeCard id="provider-home-capacity" className="client-ov-capacity" title={t.capacity} lead={t.capacityLead}>
      <div className="client-home-columns">
        {snapshot.organizationId ? (
          <AvailabilitySwitch locale={locale} organizationId={snapshot.organizationId} current={snapshot.capacity.status} detailsHref={href} idempotencyKey={availabilityKey ?? "00000000-0000-4000-8000-000000000000"} />
        ) : null}
        <dl className="client-ov-facts">
          <div><dt>{t.domains}</dt><dd>{known(snapshot.capacity.domains)}</dd></div>
          <div><dt>{t.zones}</dt><dd>{known(snapshot.capacity.zones)}</dd></div>
        </dl>
      </div>
      <Link href={href} className="client-text-link">{t.capacityUpdate}<HomeGo /></Link>
    </HomeCard>
  );
}

function ReputationCard({ locale, query, snapshot }: Section) {
  const t = providerHomeCopy[locale];
  const { published, latest, overallBasisPoints, badge } = snapshot.reputation;
  const score = overallBasisPoints === null || overallBasisPoints === undefined ? null : Math.round(overallBasisPoints / 100);
  const badgeLine = badge ? <p className="client-ov-badge" data-tone="mint">{badge}</p> : null;
  const feedback = published === null
    ? <p role="alert">{t.reputationUnavailable}</p>
    : published > 0
      ? (latest ? <p className="client-ov-quote"><small>{t.reputationLatest}</small>{latest}</p> : null)
      : <p>{t.reputationEmpty}</p>;
  return (
    <HomeCard id="provider-home-reputation" className="client-ov-ring" title={t.reputation} lead={t.reputationLead}>
      {score === null ? <>{badgeLine}{feedback}</> : (
        <div className="client-ov-split">
          <div><HomeScoreRing percent={score} value={String(score)} unit={t.reputationUnit} />{badgeLine}</div>
          <div>{feedback}</div>
        </div>
      )}
      <Link href={`/${locale}/sous-traitant/reputation${query}`} className="client-text-link">{t.reputationOpen}<HomeGo /></Link>
    </HomeCard>
  );
}

function ActivityCard({ locale, snapshot }: Omit<Section, "query">) {
  const t = providerHomeCopy[locale];
  const activity = snapshot.activity;
  const month = new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : "fr-FR", { month: "short", timeZone: "UTC" });
  return (
    <HomeCard id="provider-home-activity" className="client-ov-progress" title={t.activity} lead={t.activityLead} aside={<small>{t.sixMonths}</small>}>
      {activity?.status === "ready" ? (
        <HomeProgressChart
          months={activity.months.map((value) => month.format(new Date(value)).replace(".", ""))}
          tableLabel={t.activity}
          monthLabel={t.month}
          series={[
            { id: "requests", label: t.series.requests, values: activity.requests },
            { id: "offers", label: t.series.offers, values: activity.offers },
            { id: "missions", label: t.series.missions, values: activity.missions },
          ]}
        />
      ) : <p>{t.activityUnavailable}</p>}
    </HomeCard>
  );
}

function WorkTiles({ locale, query, counts }: { locale: Locale; query: string; counts: ProviderHomeCounts }) {
  const t = providerHomeCopy[locale];
  const base = `/${locale}/sous-traitant`;
  // An unreadable counter shows a dash, never a made-up zero.
  const value = (count: number | null) => (count === null ? "—" : String(count));
  return (
    <HomeStatTiles
      title={t.kpis}
      photo={t.photo}
      tiles={[
        { id: "requests", tone: "violet", Icon: ClipboardList, value: value(counts.consultationsDue), label: t.kpi.consultationsDue, href: `${base}/consultations${providerSearchQuery(query, { tab: "answer" })}` },
        { id: "quotes", tone: "peach", Icon: PenLine, value: value(counts.quotesInProgress), label: t.kpi.quotesInProgress, href: `${base}/devis${query}` },
        { id: "missions", tone: "mint", Icon: BriefcaseBusiness, value: value(counts.activeMissions), label: t.kpi.activeMissions, href: `${base}/missions${query}` },
      ]}
    />
  );
}

/** Provider home after docs/design/sous-traitant-dashboard-mockups/00-accueil-sous-traitant.png, from real records only. */
export function ProviderHomeBoard({ locale, query, snapshot, availabilityKey }: {
  locale: Locale;
  query: string;
  /** Ignored on purpose: the snapshot is the only source, so admin work items can never reach this home. */
  actionItems?: readonly UserActionItem[];
  snapshot?: ProviderHomeSnapshot;
  availabilityKey?: string;
  organizationName?: string | null;
}) {
  const t = providerHomeCopy[locale];
  const view: ProviderHomeView = snapshot === undefined ? "qualified" : resolveProviderHomeView(snapshot);
  const loaded = snapshot?.status === "success" ? snapshot : null;
  const facts = loaded ? objectiveFacts(loaded) : null;
  const status = facts ? providerObjectiveStatus("home", facts, locale, query) : null;
  const restriction = facts ? providerRestriction(facts, locale, query) : null;
  const progress = loaded?.qualification ?? null;
  const base = `/${locale}/sous-traitant`;
  // An incomplete folder already carries its next step in the overview below.
  const action = view === "qualified" ? status?.action ?? { label: t.openRequests, href: `${base}/consultations${query}` } : null;
  const treat = loaded?.treatItems ?? [];
  return (
    <main className="client-page provider-home" data-home-view={view}>
      <HomeHello title={t.hello(loaded?.organizationName ? organizationDisplayLabel(loaded.organizationName, locale) : null)} lead={t.lead} tip={view === "qualified" ? status?.status ?? null : null} action={action} />
      {restriction ? (
        <section role="alert" className="provider-restriction" aria-labelledby="provider-restriction-title">
          <div>
            <h2 id="provider-restriction-title">{restriction.title}</h2>
            <p>{restriction.why}</p>
          </div>
          <Link href={restriction.action.href} className="client-ghost-link">{restriction.action.label}</Link>
        </section>
      ) : null}
      {view === "unavailable" ? <p role="alert" className="client-card">{t.unavailable}</p> : null}

      {view === "unqualified" && loaded ? (
        <>
          {progress ? <QualificationOverview locale={locale} query={query} progress={progress} /> : null}
          <JourneyCard locale={locale} query={query} snapshot={loaded} />
          <ProviderHomeUnlocks locale={locale} />
        </>
      ) : null}

      {view === "restricted" ? <ProviderHomeRestricted locale={locale} query={query} blockers={snapshot?.blockers ?? []} /> : null}

      {view === "qualified" && loaded ? (
        <>
          {/* Nothing to do: the greeting already says so, the card would only repeat it. */}
          {treat.length ? <TreatCard locale={locale} query={query} items={treat} /> : null}
          <JourneyCard locale={locale} query={query} snapshot={loaded} />
          <div className="client-home-columns">
            <ConsultationsCard locale={locale} query={query} snapshot={loaded} />
            {loaded.advice ? (
              <ProviderHomeAdvice locale={locale} advice={buildHomeAdvice(loaded.advice, { folderIncomplete: Boolean(progress && progress.completed < progress.total), actionHref: status?.action?.href ?? null }, locale, query)} />
            ) : null}
          </div>
          <div className="client-ov-row" data-row="insight">
            <CapacityCard locale={locale} query={query} snapshot={loaded} availabilityKey={availabilityKey} />
            <ReputationCard locale={locale} query={query} snapshot={loaded} />
          </div>
          <div className="client-ov-row" data-row="insight">
            <ActivityCard locale={locale} snapshot={loaded} />
            <ProviderHomeMatricia locale={locale} query={query} balance={loaded.matriciaBalance ?? null} receivables={loaded.clientReceivables ?? null} />
          </div>
        </>
      ) : null}
      {view === "qualified" ? <WorkTiles locale={locale} query={query} counts={loaded?.counts ?? UNREAD} /> : null}
    </main>
  );
}
