import Link from "@/modules/shared/ui/intent-link";
import { AlertTriangle,BookOpen,CheckCircle2,Circle,CircleCheck,ClipboardList,Clock,FileText,ListChecks,MessageSquareText,Play,Send,SlidersHorizontal,Sparkles,Users,Workflow,type LucideIcon } from "lucide-react";
import type { AssistedAction,DashboardTone,FranchiseDashboardModel } from "@/modules/franchise/data/home/dashboard-model";
import { franchiseHomeCopy } from "@/modules/franchise/data/home/home-copy";
import type { FranchiseHomeOverview,FranchiseJourneyStepId,FranchiseQueueState } from "@/modules/franchise/data/home/overview";
import type { FranchiseCatalogKind } from "@/modules/franchise/data/library/workspace-model";
import { casablancaDateFormat,formatDateCasablanca,humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";
import { plural } from "@/modules/shared/lib/format/plural";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { HomeCard,HomeGo,HomeHello,HomeIcon,HomeJourney,HomePhoto,HomeRows,HomeScoreRing,HomeStatTiles,type HomeTone } from "@/modules/shared/ui/home/home-parts";
import { HomeProgressChart } from "@/modules/shared/ui/home/home-progress-chart";

const TONE_LABEL: Record<DashboardTone, [string, string]> = {
  critical: ["Urgent", "عاجل"],
  action: ["À faire", "للإنجاز"],
  info: ["Info", "معلومة"],
  done: ["À jour", "محدَّث"],
};
const PRIORITY: Record<DashboardTone, { tone: HomeTone; Icon: LucideIcon }> = {
  critical: { tone: "coral", Icon: AlertTriangle },
  action: { tone: "peach", Icon: ListChecks },
  info: { tone: "violet", Icon: Clock },
  done: { tone: "mint", Icon: CircleCheck },
};
const STEPS: Record<FranchiseJourneyStepId, { Icon: LucideIcon; path: string }> = {
  services: { Icon: BookOpen, path: "services" },
  questionnaires: { Icon: ClipboardList, path: "questionnaires" },
  rules: { Icon: SlidersHorizontal, path: "regles" },
  simulation: { Icon: Play, path: "questionnaires" },
  submission: { Icon: Send, path: "validations/en-cours" },
  publication: { Icon: CircleCheck, path: "validations/publications" },
  answers: { Icon: Users, path: "demandes" },
};
const KIND_ICON: Record<FranchiseCatalogKind, LucideIcon> = { SERVICE: Workflow, QUESTIONNAIRE: FileText, RULE: SlidersHorizontal };
const QUEUE_TONE: Record<FranchiseQueueState, HomeTone> = { RETURNED: "coral", DRAFT: "peach", SIMULATION: "violet", REVIEW: "violet", APPROVED: "mint" };

/** What to do, why, and the steps, folded under the action and named after it for screen readers. */
function StepsGuide({ action, locale, id, named = false }: { action: AssistedAction; locale: Locale; id: string; named?: boolean }) {
  const t = franchiseHomeCopy[locale];
  return (
    <details className="franchise-assist-guide">
      <summary>{named ? t.guideOf(action.label) : <>{t.guide}<span className="sr-only"> : {action.label}</span></>}</summary>
      <p id={`${id}-help`}>{action.help}</p>
      <ol>
        {action.steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
    </details>
  );
}

type Section = { locale: Locale; query: string; model: FranchiseDashboardModel; overview: FranchiseHomeOverview };

function ActivationCard({ locale, model, libraryName }: { locale: Locale; model: FranchiseDashboardModel; libraryName: string }) {
  const ar = locale === "ar";
  const first = model.activation.steps.find((step) => !step.done && step.action)?.key;
  return (
    <HomeCard id="franchise-home-activation" className="client-ov-activation" title={ar ? "تفعيل امتيازكم" : "Activation de votre franchise"} lead={ar ? `أكملوا هذه الخطوات لاستغلال «${libraryName}» بالكامل.` : `Terminez ces étapes pour exploiter pleinement « ${libraryName} ».`}>
      {model.unavailable.includes("GOVERNANCE") ? <p role="alert">{franchiseHomeCopy[locale].unavailable}</p> : null}
      <ol className="franchise-checklist">
        {model.activation.steps.map((step) => (
          <li key={step.key} data-done={step.done ? "true" : undefined}>
            {step.done ? <CheckCircle2 aria-hidden className="size-5" /> : <Circle aria-hidden className="size-5" />}
            <span>
              <strong>{step.title}</strong>
              <small>{step.detail}</small>
              <span className="sr-only">{step.done ? (ar ? "مكتمل" : "Terminé") : (ar ? "للإنجاز" : "À faire")}</span>
            </span>
            {step.action ? (
              <div className="franchise-assist">
                {/* One filled button: the first step still to do. */}
                <Link href={step.action.href} className={step.key === first ? "franchise-tool franchise-tool-primary" : "franchise-tool"} aria-describedby={`activation-${step.key}-help`}>{step.action.label}</Link>
                <StepsGuide action={step.action} locale={locale} id={`activation-${step.key}`} />
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </HomeCard>
  );
}

function StateTiles({ locale, query, model }: Omit<Section, "overview">) {
  const { tiles, tileNotes } = franchiseHomeCopy[locale];
  const base = `/${locale}/franchise/validations`, { drafts, inReview, returns, published } = model.library.versions;
  return (
    <HomeStatTiles
      title={tiles.title}
      tiles={[
        { id: "drafts", tone: "violet", Icon: FileText, value: String(drafts), label: tiles.drafts, note: tileNotes.drafts, href: `${base}/brouillons${query}` },
        { id: "review", tone: "coral", Icon: Clock, value: String(inReview), label: tiles.inReview, note: tileNotes.inReview, href: `${base}/en-cours${query}` },
        { id: "returns", tone: "peach", Icon: MessageSquareText, value: String(returns), label: tiles.returns, note: tileNotes.returns, href: `${base}/corrections${query}` },
        { id: "published", tone: "mint", Icon: BookOpen, value: String(published), label: tiles.published, note: tileNotes.published, href: `${base}/publications${query}` },
      ]}
    />
  );
}

function JourneyCard({ locale, query, overview }: Omit<Section, "model">) {
  const t = franchiseHomeCopy[locale];
  return (
    <HomeCard id="franchise-home-journey" className="client-ov-path" title={t.journey} lead={t.journeyLead}>
      <HomeJourney
        label={t.journey}
        stateLabels={t.states}
        steps={overview.journey.map((step) => ({
          id: step.id,
          state: step.state,
          Icon: STEPS[step.id].Icon,
          label: t.steps[step.id].label,
          detail: step.value === null ? t.unread : step.value > 0 ? t.steps[step.id].value(step.value) : t.steps[step.id].empty,
          href: `/${locale}/franchise/${STEPS[step.id].path}${query}`,
        }))}
      />
    </HomeCard>
  );
}

/** Contents sent back and drafts are the queue itself: repeating them in « À traiter maintenant » would count them twice. */
const QUEUE_PRIORITIES = new Set(["returns", "drafts"]);

function QueueCard({ locale, query, model, overview }: Section) {
  const t = franchiseHomeCopy[locale];
  const { rows, total } = overview.queue;
  const guides = model.priorities.filter((item) => QUEUE_PRIORITIES.has(item.key));
  // Explicit roles: below 720 px the cells are stacked and the browser would forget it is a table.
  return (
    <HomeCard id="franchise-home-queue" className="client-ov-queue" title={t.queue} lead={rows.length ? t.queueLead(rows.length, total) : undefined} aside={<Link href={`/${locale}/franchise/validations${query}`} className="client-text-link">{t.seeAll}<HomeGo /></Link>}>
      {rows.length ? (<>
        <table className="client-ov-table" role="table" aria-labelledby="franchise-home-queue-title">
          <thead role="rowgroup">
            <tr role="row">{Object.entries(t.columns).map(([key, label]) => <th key={key} role="columnheader" scope="col">{label}</th>)}</tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((row) => (
              <tr key={row.id} role="row">
                <th role="rowheader" scope="row"><div><HomeIcon Icon={KIND_ICON[row.kind]} tone={QUEUE_TONE[row.state]} /><span><Link href={row.href}>{row.title}</Link><small>{t.kinds[row.kind]}{row.version ? <> · <bdi>{row.version}</bdi></> : null}</small></span></div></th>
                <td role="cell">
                  <span className="client-ov-lang" data-missing={row.french ? undefined : "true"}>FR<span className="sr-only"> {row.french ? t.present : t.absent}</span></span>
                  <span className="client-ov-lang" data-missing={row.arabic ? undefined : "true"}>AR<span className="sr-only"> {row.arabic ? t.present : t.absent}</span></span>
                </td>
                <td role="cell"><span className="client-ov-badge" data-tone={QUEUE_TONE[row.state]}>{t.queueStates[row.state]}</span></td>
                <td role="cell">{t.next[row.next]}{row.comment ? <small dir="auto">{row.comment}</small> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {guides.length ? <div className="client-ov-guides">{guides.map((item) => <StepsGuide key={item.key} action={item.action} locale={locale} id={`queue-${item.key}`} named />)}</div> : null}
      </>) : <p>{total > 0 ? t.queueElsewhere(total) : t.queueEmpty}</p>}
    </HomeCard>
  );
}

function PriorityCard({ locale, items }: { locale: Locale; items: FranchiseDashboardModel["priorities"] }) {
  const t = franchiseHomeCopy[locale];
  return (
    <HomeCard id="franchise-home-now" className="client-ov-now" title={t.treat} lead={t.treatLead}>
      <HomeRows rows={items.map((item) => ({
        ...PRIORITY[item.tone],
        id: item.key,
        title: item.title,
        detail: item.detail,
        badge: TONE_LABEL[item.tone][locale === "ar" ? 1 : 0],
        href: item.action.href,
        extra: <StepsGuide action={item.action} locale={locale} id={`priority-${item.key}`} />,
      }))} />
    </HomeCard>
  );
}

function NetworkCard({ locale, query, model }: Omit<Section, "overview">) {
  const ar = locale === "ar", t = franchiseHomeCopy[locale];
  const { network, operations } = model;
  return (
    <HomeCard id="franchise-home-network" className="client-ov-network" title={t.network} lead={t.networkLead}>
      {network && operations ? (
        <>
          <dl className="client-ov-facts" data-columns="2">
            <div><dt>{ar ? "عملاء مدعوون" : "Clients invités"}</dt><dd>{network.clients}</dd></div>
            <div><dt>{ar ? "مقاولون مدعوون" : "Sous-traitants invités"}</dt><dd>{network.providers}</dd></div>
            <div><dt>{ar ? "مسجَّلون" : "Inscrits"}</dt><dd>{network.registered}</dd></div>
            <div><dt>{ar ? "في الانتظار" : "En attente"}</dt><dd>{network.pendingInvitations}</dd></div>
          </dl>
          <h3>{t.clients}</h3>
          <ul className="client-ov-stages">
            {operations.stages.map((stage) => <li key={stage.label}><strong>{stage.count}</strong> {stage.label}</li>)}
          </ul>
          {operations.overdueFollowups > 0 ? <p className="client-ov-warning">{plural(operations.overdueFollowups, locale, { one: "{n} relance en retard.", other: "{n} relances en retard." }, { one: "متابعة واحدة متأخرة.", two: "متابعتان متأخرتان.", few: "{n} متابعات متأخرة.", other: "{n} متابعة متأخرة." })}</p> : null}
          <p className="client-ov-links">
            {network.actions.map((action) => <Link key={action.href} href={action.href} className="client-text-link">{action.label}<HomeGo /></Link>)}
          </p>
        </>
      ) : <p role="alert">{t.unavailable}</p>}
      <Link href={`/${locale}/franchise/fournisseurs${query}`} className="client-text-link">{t.networkOpen}<HomeGo /></Link>
    </HomeCard>
  );
}

function ScoreCard({ locale, query, model }: Omit<Section, "overview">) {
  const t = franchiseHomeCopy[locale], { score } = model, objective = score?.objectives[0];
  return (
    <HomeCard id="franchise-home-score" className="client-ov-ring" title={t.score} lead={score ? score.period : undefined}>
      {score ? (
        <>
          <div className="client-ov-split">
            <div>
              <HomeScoreRing percent={score.globalPoints} value={String(score.globalPoints)} unit={t.scoreUnit} />
              <p className="client-ov-badge" data-tone={PRIORITY[score.healthTone].tone}>{score.health}</p>
            </div>
            <dl className="client-ov-axes">
              {score.axes.map((axis) => <div key={axis.label} data-tone={axis.tone}><dt>{axis.label}</dt><dd dir="ltr">{axis.percent}</dd></div>)}
            </dl>
          </div>
          {objective ? <p className="client-ov-quote"><small>{t.objective}</small><span>{objective.title} · <bdi dir="ltr">{objective.progress}</bdi></span><small>{t.due} {humanizeIsoDatesInText(objective.dueOn, locale)}</small></p> : null}
          <small>{t.scoreHuman}</small>
        </>
      ) : model.unavailable.includes("CRM") ? <p role="alert">{t.unavailable}</p> : <p>{t.scoreEmpty}</p>}
      <Link href={`/${locale}/franchise/performance${query}`} className="client-text-link">{t.scoreOpen}<HomeGo /></Link>
    </HomeCard>
  );
}

function MandateCard({ locale, query, model, overview, libraryName }: Section & { libraryName: string }) {
  const t = franchiseHomeCopy[locale], { services, questionnaires, questions, rules, missing } = model.library;
  return (
    <HomeCard id="franchise-home-mandate" className="client-ov-mandate" title={t.mandate} lead={t.mandateLead}>
      <dl className="client-ov-facts">
        <div><dt>{t.library}</dt><dd>{libraryName}</dd></div>
        {overview.territory ? <div><dt>{t.territory}</dt><dd>{overview.territory[locale]}</dd></div> : null}
        <div><dt>{t.content}</dt><dd>{t.contentValue(services, questionnaires, questions, rules)}</dd></div>
      </dl>
      {missing.length ? <ul className="client-ov-warning">{missing.map((item) => <li key={item}>{item}</li>)}</ul> : null}
      <Link href={`/${locale}/franchise/perimetre${query}`} className="client-text-link">{t.mandateOpen}<HomeGo /></Link>
    </HomeCard>
  );
}

function RemindersCard({ locale }: { locale: Locale }) {
  const t = franchiseHomeCopy[locale];
  return (
    <HomeCard id="franchise-home-reminders" className="client-ov-reminders" title={t.reminders}>
      <ul>{t.reminderList.map((item) => <li key={item}>{item}</li>)}</ul>
    </HomeCard>
  );
}

function ProgressCard({ locale, overview }: { locale: Locale; overview: FranchiseHomeOverview }) {
  const t = franchiseHomeCopy[locale], { progress } = overview;
  const month = new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : "fr-FR", { month: "short", timeZone: "UTC" });
  return (
    <HomeCard id="franchise-home-progress" className="client-ov-progress" title={t.progress} lead={t.progressLead} aside={<small>{t.sixMonths}</small>}>
      {progress.status === "ready" ? (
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
      ) : <p role="alert">{t.unavailable}</p>}
    </HomeCard>
  );
}

function FinanceCard({ locale, model }: { locale: Locale; model: FranchiseDashboardModel }) {
  const t = franchiseHomeCopy[locale], { finance } = model;
  return (
    <HomeCard id="franchise-home-finance" className="client-ov-money" title={t.finance} lead={finance?.period ?? t.financeLead}>
      {finance ? (
        <>
          {finance.period === null ? <p>{t.financeEmpty}</p> : (
            <dl className="client-ov-facts">
              <div><dt>{t.share}{finance.sharePercent ? <> · <bdi dir="ltr">{finance.sharePercent}</bdi></> : null}</dt><dd className="client-ov-amount"><bdi>{finance.franchiseeShare ?? t.notComputed}</bdi></dd></div>
              <div><dt>{t.distributable}</dt><dd><bdi>{finance.distributable ?? t.notComputed}</bdi></dd></div>
            </dl>
          )}
          <dl className="client-ov-facts">
            <div>
              <dt>{t.entryFee}</dt>
              <dd>{finance.exempt ? t.entryFeeExempt : finance.entryFee ? <><bdi>{finance.entryFee.remaining}</bdi> {t.entryFeeLeft} · {finance.entryFee.mode}</> : t.entryFeeNone}{finance.entryFee ? <small className="block font-normal">{t.entryFeeNote}</small> : null}</dd>
            </div>
          </dl>
          <Link href={finance.href} className="client-text-link">{t.financeOpen}<HomeGo /></Link>
        </>
      ) : <p role="alert">{t.unavailable}</p>}
    </HomeCard>
  );
}

function QuickCard({ locale, query, model }: Omit<Section, "overview">) {
  const t = franchiseHomeCopy[locale];
  const looks: Array<{ tone: HomeTone; Icon: LucideIcon }> = [{ tone: "violet", Icon: Workflow }, { tone: "coral", Icon: FileText }, { tone: "mint", Icon: SlidersHorizontal }];
  return (
    <HomeCard id="franchise-home-quick" className="client-ov-quick" title={t.quick} lead={t.quickLead}>
      <HomeRows rows={[
        ...model.library.actions.map((action, index) => ({ ...(looks[index] ?? { tone: "violet" as const, Icon: Sparkles }), id: action.href, badge: t.quickBadge, title: action.label, detail: action.help, href: action.href })),
        { id: "simulate", tone: "peach", Icon: Play, badge: t.simulateBadge, title: t.simulate, detail: t.simulateHelp, href: `/${locale}/franchise/questionnaires${query}` },
      ]} />
    </HomeCard>
  );
}

const RECENT_SHOWN = 4;

function RecentCard({ locale, query, model }: Omit<Section, "overview">) {
  const t = franchiseHomeCopy[locale];
  const time = casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { hour: "2-digit", minute: "2-digit" });
  return (
    <HomeCard id="franchise-home-recent" className="client-ov-recent" title={t.recent} aside={<Link href={`/${locale}/franchise/fournisseurs${query}`} className="client-text-link">{t.seeAll}<HomeGo /></Link>}>
      {model.unavailable.includes("CRM") ? <p role="alert">{t.unavailable}</p> : model.recent.length ? (
        <ol className="client-ov-timeline">
          {model.recent.slice(0, RECENT_SHOWN).map((item) => (
            <li key={item.id}>
              <strong>{item.title}</strong>
              <span>{item.detail}{item.count > 1 ? <> <bdi dir="ltr">× {item.count}</bdi></> : null}</span>
              <time dateTime={item.at}>{formatDateCasablanca(item.at, locale)} · <bdi>{time.format(new Date(item.at))}</bdi></time>
            </li>
          ))}
        </ol>
      ) : <p>{t.recentEmpty}</p>}
    </HomeCard>
  );
}

/** Franchise home after docs/design/franchise-dashboard-mockups/00-accueil-bibliotheque-mandatee.png, from real records only. */
export function FranchiseDashboardBoard({ locale, query, title, lead, status, model, overview, libraryName }: Section & { title: string; lead: string; status: string | null; libraryName: string }) {
  // Activation steps already have their own block: do not repeat them in « À traiter maintenant ».
  const activationShown = !model.activation.complete;
  const priorities = model.priorities.filter((item) => !(activationShown && item.key.startsWith("activation-")) && !(overview.queue.rows.length && QUEUE_PRIORITIES.has(item.key)));
  const first = model.priorities[0];
  const section = { locale, query, model, overview };
  return (
    <main className="client-page franchise-dashboard">
      <HomeHello title={title} lead={lead} tip={first?.title ?? status} action={first?.action ?? null} />
      {activationShown ? <ActivationCard locale={locale} model={model} libraryName={libraryName} /> : null}
      <StateTiles {...section} />
      <JourneyCard {...section} />
      <div className="client-ov-row" data-row="work">
        <QueueCard {...section} />
        <div className="client-ov-stack">
          {priorities.length ? <PriorityCard locale={locale} items={priorities} /> : null}
          <RemindersCard locale={locale} />
        </div>
      </div>
      <div className="client-ov-row" data-row="insight">
        <ScoreCard {...section} />
        <NetworkCard {...section} />
      </div>
      <div className="client-ov-row" data-row="thirds">
        <ProgressCard {...section} />
        <FinanceCard {...section} />
        <MandateCard {...section} libraryName={libraryName} />
      </div>
      <div className="client-ov-row" data-row="thirds">
        <QuickCard {...section} />
        <RecentCard {...section} />
        <HomePhoto caption={franchiseHomeCopy[locale].photo} />
      </div>
    </main>
  );
}
