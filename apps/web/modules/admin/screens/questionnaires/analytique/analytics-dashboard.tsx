import { BarChart3,CalendarRange,FileQuestion,Layers,ListChecks,LogOut,PlayCircle,ShieldCheck,TrendingUp,UserRoundCheck,type LucideIcon } from "lucide-react";

import { formatCivilDay } from "@/modules/shared/lib/format/display";
import type { Dashboard,Trend } from "@/modules/shared/lib/questionnaire-abandonment-analytics/model";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Messages } from "./messages";

type Locale = "fr" | "ar";

const pct = (bps: number, locale: Locale) => new Intl.NumberFormat(locale === "ar" ? "ar-MA-u-nu-latn" : "fr-MA", { maximumFractionDigits: 1 }).format(bps / 100);

function TrendCard({ row, locale, m }: { row: Trend; locale: Locale; m: Messages }) {
  const rate = pct(row.abandonmentRateBps, locale);
  const worse = row.deltaBps !== null && row.deltaBps > 0;
  return (
    <li>
      <div className="ws-cards__head">
        <h3>{locale === "ar" ? row.labelAr : row.labelFr}</h3>
        <span className="client-status-chip" data-tone={worse ? "coral" : row.deltaBps ? "mint" : "violet"}>
          {row.deltaBps === null ? m.firstPeriod : row.deltaBps === 0 ? m.stable : `${worse ? "+" : "−"}${pct(Math.abs(row.deltaBps), locale)} ${m.points}`}
        </span>
      </div>
      <meter className="ws-meter" min={0} max={100} value={row.abandonmentRateBps / 100} aria-label={`${m.rate} : ${rate} %`}>{rate} %</meter>
      <dl className="ws-lines">
        <div><dt>{m.rate}</dt><dd>{rate} %</dd></div>
        <div><dt>{m.abandonments}</dt><dd>{row.abandonmentCount} / {row.sampleCount}</dd></div>
        <div><dt>{m.period}</dt><dd><time dateTime={row.periodStart}>{formatCivilDay(row.periodStart.slice(0, 10), locale)}</time> – <time dateTime={row.periodEnd}>{formatCivilDay(row.periodEnd.slice(0, 10), locale)}</time></dd></div>
      </dl>
    </li>
  );
}

export function AnalyticsDashboard({ d, locale, m }: { d: Dashboard; locale: Locale; m: Messages }) {
  const groups: { id: string; title: string; rows: Trend[]; Icon: LucideIcon; tone: "violet" | "peach" | "mint" }[] = [
    { id: "questionnaires", title: m.questionnaires, rows: d.questionnaires, Icon: ListChecks, tone: "violet" },
    { id: "sections", title: m.sections, rows: d.sections, Icon: Layers, tone: "peach" },
    { id: "questions", title: m.questions, rows: d.questions, Icon: FileQuestion, tone: "mint" },
  ];
  const shown = groups.filter((group) => group.rows.length);
  const started = d.questionnaires.reduce((sum, row) => sum + row.sampleCount, 0);
  const left = d.questionnaires.reduce((sum, row) => sum + row.abandonmentCount, 0);
  const highest = d.questionnaires.reduce((max, row) => Math.max(max, row.abandonmentRateBps), 0);
  return (
    <>
      <WorkspaceFigures
        title={m.title}
        items={[
          { id: "started", label: m.measured, value: started, note: m.latest, tone: "violet", Icon: PlayCircle },
          { id: "left", label: m.given, value: left, note: m.latest, tone: "coral", Icon: LogOut },
          { id: "highest", label: m.highest, value: started ? `${pct(highest, locale)} %` : "—", tone: "peach", Icon: TrendingUp },
          { id: "periods", label: m.periods, value: d.periods, tone: "mint", Icon: CalendarRange },
        ]}
      />
      {shown.length ? shown.map(({ id, title, rows, Icon, tone }) => (
        <section key={id} className="client-card client-stack" aria-labelledby={id}>
          <WorkspaceHeading id={id} Icon={Icon} tone={tone} title={title} />
          <PagedList locale={locale} label={title} className="ws-cards" pageSize={8} items={rows.map((row) => <TrendCard key={`${row.questionnaireVersionId}:${row.dimensionType}:${row.sectionId}:${row.questionVersionId}`} row={row} locale={locale} m={m} />)} />
        </section>
      )) : <WorkspaceEmpty Icon={BarChart3} title={m.empty} detail={m.emptyDetail.replace("{n}", String(d.policy.minimumGroupSize))} />}
      <WorkspaceDisclosure id="policy" Icon={ShieldCheck} tone="mint" title={m.policy} detail={m.methodology}>
        <dl className="ws-lines">
          <div><dt>{m.policyVersion}</dt><dd>{m.versionShort} {d.policy.version}</dd></div>
          <div><dt>{m.threshold}</dt><dd>{d.policy.minimumGroupSize} {m.sessions}</dd></div>
          <div><dt>{m.period}</dt><dd>{d.policy.aggregationPeriodDays} {m.days}</dd></div>
          <div><dt>{m.retention}</dt><dd>{d.policy.retentionDays} {m.days}</dd></div>
        </dl>
        <p className="client-access-note"><strong>{m.privacyTitle}.</strong> {m.privacyText}</p>
        <p className="client-access-note"><UserRoundCheck aria-hidden className="size-4" /> <strong>{m.humanTitle}.</strong> {m.humanText}</p>
        {d.limited ? <p className="client-access-note">{m.limited}</p> : null}
      </WorkspaceDisclosure>
    </>
  );
}
