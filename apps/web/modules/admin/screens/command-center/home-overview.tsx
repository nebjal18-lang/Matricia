import Link from "@/modules/shared/ui/intent-link";
import { AlertTriangle, BookOpen, Boxes, CircleAlert, CircleCheck, ClipboardCheck, Clock, FileText, Flag, FolderOpen, Landmark, Scale, ShieldAlert, type LucideIcon } from "lucide-react";
import { adminHomeCopy } from "@/modules/admin/data/command-center/home-copy";
import { countLabel, type AdminHomeWork } from "@/modules/admin/data/command-center/home-overview";
import type { LaunchReadiness } from "@/modules/admin/data/command-center/home-state";
import { dossierHref, isWorkOverdue, workItemOrganizationLabel } from "@/modules/admin/data/command-center/view-model";
import type { WorkMetrics } from "@/modules/admin/data/command-center/work-metrics";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { HomeActionTiles, HomeCard, HomeGo, HomeRows, HomeScoreRing, HomeStatTiles, type HomeTone } from "@/modules/shared/ui/home/home-parts";
import { HomeProgressChart } from "@/modules/shared/ui/home/home-progress-chart";

type Kind = keyof typeof adminHomeCopy.fr.kinds;
const KINDS: Record<Kind, { tone: HomeTone; Icon: LucideIcon }> = {
  DISPUTE: { tone: "coral", Icon: Scale },
  SLA_BREACH: { tone: "coral", Icon: Clock },
  FINANCE: { tone: "peach", Icon: Landmark },
  DOCUMENT: { tone: "mint", Icon: FileText },
  CATALOG: { tone: "violet", Icon: BookOpen },
  APPROVAL: { tone: "violet", Icon: ClipboardCheck },
  RISK_FLAG: { tone: "coral", Icon: ShieldAlert },
  POOL: { tone: "peach", Icon: Boxes },
  EXCEPTION: { tone: "peach", Icon: AlertTriangle },
  MANUAL_REVIEW: { tone: "mint", Icon: CircleCheck },
};
const isKind = (value: string): value is Kind => Object.hasOwn(KINDS, value);

type Shared = { locale: Locale; query: string };
const QUEUE = "command-work-items";
const queueHref = ({ locale, query }: Shared, focus?: string) => {
  const params = new URLSearchParams(query);
  if (focus) params.set("focus", focus);
  return `/${locale}/administration/command-center${params.size ? `?${params}` : ""}#${QUEUE}`;
};

/** What waits for a decision: four figures, then the four most urgent cases. */
export function AdminHomeWorkCards({ locale, query, work, approvals, organizationNames, now }: Shared & { work: AdminHomeWork; approvals: number; organizationNames: Record<string, { organization_name: string | null }>; now: string }) {
  const t = adminHomeCopy[locale], { summary, truncated } = work;
  return (
    <>
      <HomeStatTiles
        title={t.tiles.title}
        tiles={[
          { id: "open", tone: "violet", Icon: FolderOpen, value: countLabel(summary.ordered.length, truncated), label: t.tiles.open, note: t.notes.open, href: queueHref({ locale, query }) },
          { id: "overdue", tone: "coral", Icon: Clock, value: countLabel(summary.overdue, truncated), label: t.tiles.overdue, note: t.notes.overdue, href: queueHref({ locale, query }, "overdue") },
          { id: "critical", tone: "peach", Icon: CircleAlert, value: String(summary.critical), label: t.tiles.critical, note: t.notes.critical, href: queueHref({ locale, query }, "critical") },
          { id: "approvals", tone: "mint", Icon: ClipboardCheck, value: String(approvals), label: t.tiles.approvals, note: t.notes.approvals, href: queueHref({ locale, query }, "approvals") },
        ]}
      />
      <HomeCard id="admin-home-treat" className="client-ov-treat" title={t.treat} lead={t.treatLead} aside={<Link href={queueHref({ locale, query })} className="client-text-link">{t.seeQueue}<HomeGo /></Link>}>
        {work.priorities.length ? (
          <HomeActionTiles tiles={work.priorities.map((item) => {
            const kind = isKind(item.sourceKind) ? item.sourceKind : null, date = formatDateCasablanca(item.dueAt, locale);
            return {
              id: item.id,
              ...(kind ? KINDS[kind] : { tone: "violet" as const, Icon: Flag }),
              badge: kind ? t.kinds[kind] : t.kindOther,
              title: locale === "ar" ? item.titleAr : item.titleFr,
              detail: workItemOrganizationLabel(item, locale, organizationNames[item.id]?.organization_name),
              note: isWorkOverdue(item.dueAt, now) ? t.late(date) : t.before(date),
              href: dossierHref(locale, item, query),
            };
          })} />
        ) : <p>{t.treatEmpty}</p>}
      </HomeCard>
    </>
  );
}

/** Eight weeks of closed cases, with the pace at which new ones are taken in charge. */
export function AdminHomePace({ locale, metrics, truncated }: { locale: Locale; metrics: WorkMetrics | null; truncated: boolean }) {
  const t = adminHomeCopy[locale];
  const day = new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : "fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <HomeCard id="admin-home-pace" className="client-ov-progress" title={t.chart} lead={t.chartLead} aside={<small>{t.eightWeeks}</small>}>
      {metrics ? (
        <>
          <HomeProgressChart
            months={metrics.weeks.map((week) => day.format(new Date(`${week.weekStart}T00:00:00Z`)).replace(".", ""))}
            tableLabel={t.chart}
            monthLabel={t.week}
            series={[
              { id: "requests", label: t.closed, values: metrics.weeks.map((week) => week.resolved) },
              { id: "offers", label: t.closedLate, values: metrics.weeks.map((week) => week.resolvedLate) },
            ]}
          />
          <dl className="client-ov-facts" data-columns="3">
            <div><dt>{t.claim}</dt><dd>{metrics.medianClaimHours === null ? "—" : t.hours(metrics.medianClaimHours)}</dd></div>
            <div><dt>{t.openLate}</dt><dd>{metrics.openOverdue}</dd></div>
            <div><dt>{t.trendTitle}</dt><dd>{t.trend[metrics.trend]}</dd></div>
          </dl>
          {truncated ? <small>{t.volume}</small> : null}
        </>
      ) : <p role="status">{t.chartUnavailable}</p>}
    </HomeCard>
  );
}

/** Settings still missing before the public opening, computed from the delivery preparation. */
export function AdminLaunchReadiness({ locale, query, readiness }: Shared & { readiness: LaunchReadiness }) {
  const t = adminHomeCopy[locale], missing = readiness.items.filter((item) => !item.done);
  return (
    <HomeCard id="admin-home-ready" className="client-ov-ring" title={readiness.ready ? t.readyDone : t.ready} lead={readiness.ready ? undefined : t.readyLead}>
      <div className="client-ov-ring-body"><HomeScoreRing percent={Math.round((readiness.done / Math.max(1, readiness.total)) * 100)} value={String(readiness.done)} unit={t.readyUnit(readiness.total)} /></div>
      {missing.length ? <HomeRows rows={missing.map((item) => ({ id: item.id, tone: "peach", Icon: CircleAlert, title: item.label, detail: item.detail, badge: t.toSettle, href: item.href }))} /> : null}
      <Link href={`/${locale}/administration/preparation${query}`} className="client-text-link">{t.readyOpen}<HomeGo /></Link>
    </HomeCard>
  );
}
