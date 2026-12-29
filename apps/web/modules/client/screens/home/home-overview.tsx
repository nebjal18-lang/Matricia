import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Check, CheckCircle2, FileText, ListChecks, Mail, MessageCircle, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import type { HomeComparison, HomeProgress } from "@/modules/client/data/home/extras-model";
import { clientHomeSteps, isResumeRequestStatus, splitProjectTitle, type ClientFeaturedProject, type ClientHomeCounts, type ClientHomeInsights, type ClientPriorityRow, type ClientPrioritySituation } from "@/modules/client/data/home/view-model";
import { formatMinorExact } from "@/modules/client/data/rfq/model";
import { CLIENT_HOME_INBOX_ANCHOR } from "@/modules/client/ui/client-legacy-routes";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { homeOverviewCopy } from "./home-overview-copy";
import { HomeProgressChart } from "./home-progress-chart";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";

const ROW_ICONS: Partial<Record<ClientPrioritySituation, typeof FileText>> = {
  QUOTES: ListChecks,
  DELIVERABLE: Check,
  APPROVAL: CheckCircle2,
  MESSAGE: MessageCircle,
};

function Go() {
  return <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />;
}

function Card({ id, title, lead, aside, className, children }: { id: string; title: string; lead?: string | undefined; aside?: ReactNode; className: string; children: ReactNode }) {
  return (
    <section id={id} className={`client-card ${className}`} aria-labelledby={`${id}-title`}>
      <header>
        <h2 id={`${id}-title`}>{title}</h2>
        {aside}
        {lead ? <p>{lead}</p> : null}
      </header>
      {children}
    </section>
  );
}

export function HomeProjectCard({ locale, query, project }: { locale: Locale; query: string; project: ClientFeaturedProject | null }) {
  const t = homeOverviewCopy[locale];
  if (!project) {
    return (
      <Card id="projet" className="client-ov-project" title={t.noProjectTitle} lead={t.noProjectLead}>
        <Link href={`/${locale}/besoin${query}`} className="client-text-link">{t.describeNeed}<Go /></Link>
      </Card>
    );
  }
  const { title, detail } = splitProjectTitle(project.title);
  const steps = clientHomeSteps(project.steps);
  const current = steps.find((step) => step.state === "current")?.id ?? "need";
  const received = project.quoteCount > 0;
  const state = isResumeRequestStatus(project.status) ? t.states.draft : current === "offers" && received ? t.states.received : t.states[current];
  return (
    <Card id="projet" className="client-ov-project" title={title} lead={detail ?? undefined} aside={<span className="client-ov-pill">{state}</span>}>
      <ol className="client-ov-steps" aria-label={t.stepsLabel}>
        {steps.map((step) => (
          <li key={step.id} data-state={step.state} aria-current={step.state === "current" ? "step" : undefined}>
            <span aria-hidden>{step.state === "done" ? <Check className="size-3.5" /> : null}</span>
            {t.steps[step.id]}
            {step.state === "done" ? <span className="sr-only"> ({t.stepDone})</span> : null}
          </li>
        ))}
      </ol>
      <div className="client-ov-project-foot">
        <p><Sparkles aria-hidden className="size-4" /><span>{current === "offers" && received ? <><strong>{t.offersReceived(project.quoteCount)}</strong> · {t.hints.received}</> : t.hints[current]}</span></p>
        <Link href={`${project.href}${query}`} className="client-text-link">{t.openProject}<Go /></Link>
      </div>
    </Card>
  );
}

export function HomeTodoCard({ locale, rows, error, errorText }: { locale: Locale; rows: readonly ClientPriorityRow[]; error: boolean; errorText: string }) {
  const t = homeOverviewCopy[locale];
  const shown = rows.slice(0, 3);
  return (
    <Card id={CLIENT_HOME_INBOX_ANCHOR} className="client-ov-todo" title={t.todo} aside={rows.length ? <small>{t.actions(rows.length)}</small> : null}>
      {error ? <p role="alert">{errorText}</p> : null}
      {!shown.length && !error ? <p>{t.todoEmpty}</p> : null}
      {shown.length ? (
        <ul>
          {shown.map((row) => {
            const Icon = ROW_ICONS[row.situation] ?? FileText;
            return (
              <li key={row.id}>
                <Link href={row.href}>
                  <span className="client-ov-icon" data-tone="coral" aria-hidden><Icon className="size-4" /></span>
                  <span><strong>{row.title}</strong><small>{row.dossier}</small></span>
                  <Go />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </Card>
  );
}

const RING = 2 * Math.PI * 52;

export function HomeDecisionRing({ locale, query, counts }: { locale: Locale; query: string; counts: ClientHomeCounts | null }) {
  const t = homeOverviewCopy[locale];
  const offers = counts?.quotesToReview ?? null;
  const decisions = counts?.pendingDecisions ?? null;
  const known = offers !== null && decisions !== null;
  const total = (offers ?? 0) + (decisions ?? 0);
  const gap = offers && decisions ? 10 : 0;
  const offersArc = total ? ((offers ?? 0) / total) * RING : 0;
  return (
    <Card id="decisions" className="client-ov-ring" title={known ? t.ringTitle(total) : t.ringTitleUnknown} lead={t.ringLead}>
      <div className="client-ov-ring-body">
        <div className="client-ov-ring-figure">
          <svg viewBox="0 0 128 128" aria-hidden="true">
            <circle cx="64" cy="64" r="52" className="client-ov-ring-track" />
            {offers ? <circle cx="64" cy="64" r="52" data-series="requests" strokeDasharray={`${Math.max(0, offersArc - gap)} ${RING}`} transform="rotate(-90 64 64)" /> : null}
            {decisions ? <circle cx="64" cy="64" r="52" data-series="offers" strokeDasharray={`${Math.max(0, RING - offersArc - gap)} ${RING}`} strokeDashoffset={-offersArc} transform="rotate(-90 64 64)" /> : null}
          </svg>
          <p><strong>{known ? total : "–"}</strong><span>{known ? t.ringUnit : t.unavailable}</span></p>
        </div>
        <ul>
          <li data-series="requests"><Link href={`/${locale}/client/demandes${query}`}>{t.ringOffers} <strong>{offers ?? "–"}</strong></Link></li>
          <li data-series="offers"><Link href={`/${locale}/client/missions${query}`}>{t.ringDecisions} <strong>{decisions ?? "–"}</strong></Link></li>
        </ul>
      </div>
      <p className="client-ov-script">{t.ringScript}</p>
    </Card>
  );
}

export function HomeProgressCard({ locale, progress }: { locale: Locale; progress: HomeProgress | null }) {
  const t = homeOverviewCopy[locale];
  const month = new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : "fr-MA", { month: "short", timeZone: "UTC" });
  return (
    <Card id="avancement" className="client-ov-progress" title={t.progress} lead={t.progressLead} aside={<small>{t.sixMonths}</small>}>
      {progress === null ? <div className="client-ov-loading" aria-hidden /> : progress.status === "unavailable" ? <p>{t.progressUnavailable}</p> : (
        <HomeProgressChart
          months={progress.months.map((value) => month.format(new Date(value)).replace(".", ""))}
          tableLabel={t.progress}
          monthLabel={t.month}
          series={[
            { id: "requests", label: t.series.requests, values: progress.requests },
            { id: "offers", label: t.series.offers, values: progress.offers },
            { id: "missions", label: t.series.missions, values: progress.missions },
          ]}
        />
      )}
    </Card>
  );
}

export function HomeCompareCard({ locale, query, comparison, project }: { locale: Locale; query: string; comparison: HomeComparison | null; project: ClientFeaturedProject | null }) {
  const t = homeOverviewCopy[locale];
  const link = project && project.quoteCount > 0 ? <Link href={`${project.href}${query}`} className="client-text-link">{t.compareOpen}<Go /></Link> : null;
  return (
    <Card id="comparaison" className="client-ov-compare" title={t.compare} lead={t.compareLead} aside={link}>
      {comparison === null ? <div className="client-ov-loading" aria-hidden /> : null}
      {comparison?.status === "unavailable" ? <p>{t.compareUnavailable}</p> : null}
      {comparison?.status === "none" ? <p>{project && project.quoteCount > 0 ? t.compareReady(project.quoteCount) : t.compareNone}</p> : null}
      {comparison?.status === "ready" ? (
        <>
          <ul>
            {comparison.offers.map((offer, index) => {
              const letter = t.letters[index] ?? String(index + 1);
              return (
                <li key={offer.quoteId}>
                  <span className="client-ov-letter" data-rank={index} aria-hidden>{letter}</span>
                  <dl aria-label={t.offer(letter)}>
                    <div data-series="requests"><dt>{t.price}</dt><dd><i style={{ inlineSize: `${offer.bars.price}%` }} /></dd><dd dir="ltr">{formatMinorExact(offer.totalMinor, offer.currency, locale)}</dd></div>
                    <div data-series="offers"><dt>{t.duration}</dt><dd><i style={{ inlineSize: `${offer.bars.duration}%` }} /></dd><dd>{t.days(offer.durationDays)}</dd></div>
                    <div data-series="missions"><dt>{t.deliverables}</dt><dd><i style={{ inlineSize: `${offer.bars.deliverables}%` }} /></dd><dd>{offer.deliverablesCount}</dd></div>
                  </dl>
                </li>
              );
            })}
          </ul>
          <small>{t.barsNote}</small>
        </>
      ) : null}
    </Card>
  );
}

export function HomeTiles({ locale, query, insights }: { locale: Locale; query: string; insights: ClientHomeInsights }) {
  const t = homeOverviewCopy[locale];
  const due = insights.nextMilestoneDue
    ? casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "long" }).format(new Date(insights.nextMilestoneDue))
    : null;
  const tiles = [
    { id: "documents", tone: "violet", Icon: FileText, label: t.tileDocuments, value: insights.documentsToReview === null ? t.unavailable : t.documents(insights.documentsToReview), note: t.tileDocumentsNote, href: `/${locale}/client/documents${query}` },
    { id: "milestone", tone: "peach", Icon: CalendarDays, label: t.tileMilestone, value: insights.nextMilestoneTitle ?? t.noMilestone, note: due ?? t.tileMilestoneNote, href: `/${locale}/client/missions${query}` },
    { id: "messages", tone: "mint", Icon: Mail, label: t.tileMessages, value: insights.messagesToHandle === null ? t.unavailable : t.messages(insights.messagesToHandle), note: t.tileMessagesNote, href: `/${locale}/messagerie${query}` },
  ] as const;
  return (
    <section className="client-ov-tiles" aria-label={t.tiles}>
      {tiles.map(({ id, tone, Icon, label, value, note, href }) => (
        <Link key={id} href={href} className="client-card client-ov-tile">
          <span className="client-ov-icon" data-tone={tone} aria-hidden><Icon className="size-5" /></span>
          <span><small>{label}</small><strong>{value}</strong><small>{note}</small></span>
          <Go />
        </Link>
      ))}
      <figure className="client-ov-photo">
        <Image src="/home-v2/hero-collaboration.png" alt="" fill sizes="(max-width: 960px) 100vw, 360px" />
        <figcaption>{t.photo}</figcaption>
      </figure>
    </section>
  );
}
