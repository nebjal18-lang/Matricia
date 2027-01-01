"use client";
import { History,Send,Sun } from "lucide-react";
import { FOLLOWUP_TIME_ZONES } from "@/modules/franchise/data/followups/model";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";

import { requireCommandKey } from "@/modules/franchise/screens/command-key";

import { useActionState,useId } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { formatBasisPoints,type FranchiseDigestDashboard } from "@/modules/franchise/data/digest/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { configureDigest,type FranchiseDigestActionState } from "./actions";
import type { FranchiseDigestMessages } from "./messages";

const idle: FranchiseDigestActionState = { status: "idle" };
function dateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
}
const number = (value: number, locale: Locale) => new Intl.NumberFormat(locale === "ar" ? "ar-MA" : "fr-MA", { numberingSystem: "latn" }).format(value);

function Feedback({ state, m }: { state: FranchiseDigestActionState; m: FranchiseDigestMessages }) {
  const message =
    state.status === "success"
      ? m.saved
      : state.status === "error"
        ? state.reason === "VALIDATION"
          ? m.validation
          : state.reason === "FORBIDDEN" || state.reason === "UNAUTHENTICATED"
            ? m.forbidden
            : state.reason === "CONFLICT"
              ? m.conflict
              : m.failed
        : "";
  return (
    <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className={state.status === "error" ? "min-h-5 text-sm text-destructive" : "min-h-5 text-sm text-primary"}>
      {message}
    </p>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd dir="auto">
        {value}
      </dd>
    </div>
  );
}

export function FranchiseDigestPanel({ dashboard, locale, m, keys }: { dashboard: FranchiseDigestDashboard; locale: Locale; m: FranchiseDigestMessages; keys: Record<string, string> }) {
  return (
    <div className="client-stack">
          {dashboard.franchises.map((franchise) => (
            <ConfigurationCard
              key={franchise.id}
              franchise={franchise}
              current={dashboard.configurations.find((item) => item.franchise_id === franchise.id)}
              userId={dashboard.currentUserId}
              locale={locale}
              m={m}
              keyValue={requireCommandKey(keys[franchise.id])}
            />
          ))}
      <section aria-labelledby="digest-history" className="client-card">
        <WorkspaceHeading id="digest-history" Icon={History} tone="peach" title={m.history} {...(dashboard.digests.length ? {} : { detail: m.emptyHistory })} />
        <div className="ws-cards">
          {dashboard.digests.map((digest) => (
            <DigestCard key={digest.id} digest={digest} locale={locale} m={m} />
          ))}
        </div>
      </section>
      <section aria-labelledby="digest-delivery" className="client-card">
        <WorkspaceHeading id="digest-delivery" Icon={Send} tone="mint" title={m.delivery} {...(dashboard.jobs.length ? {} : { detail: m.noJobs })} />
        <ul className="client-feed">
          {dashboard.jobs.map((job) => (
            <li key={job.id}>
              <span>
                <strong><time dateTime={job.updated_at}>{dateTime(job.updated_at)}</time></strong>
                <small>{m.attempts} : {number(job.attempt_count, locale)}{job.next_attempt_at ? ` · ${m.nextAttempt} : ${dateTime(job.next_attempt_at)}` : ""}</small>
              </span>
              <span className="client-status-chip" data-tone="sky">{m.statusLabels[job.status]}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ConfigurationCard({
  franchise,
  current,
  userId,
  locale,
  m,
  keyValue,
}: {
  franchise: FranchiseDigestDashboard["franchises"][number];
  current: FranchiseDigestDashboard["configurations"][number] | undefined;
  userId: string;
  locale: Locale;
  m: FranchiseDigestMessages;
  keyValue: string;
}) {
  const id = useId(),
    [state, action, pending] = useActionState(configureDigest, idle);
  return (
    <section className="client-card" aria-labelledby={`${id}-title`}>
      <WorkspaceHeading id={`${id}-title`} Icon={Sun} title={m.configure} detail={m.scopeText}>
        <span className="client-status-chip" data-tone={current?.enabled ? "mint" : "sky"}>{current ? (current.enabled ? m.active : m.inactive) : locale === "ar" ? "غير مفعل" : "Pas encore réglé"}</span>
      </WorkspaceHeading>
      <p className="client-access-note">{locale === "ar" ? franchise.territoryNameAr : franchise.territoryNameFr} · {m.recipient} : {m.myAccount}</p>
      <form action={action} className="ws-form">
        <input type="hidden" name="uiLocale" value={locale} />
        <input type="hidden" name="franchiseId" value={franchise.id} />
        <input type="hidden" name="recipientUserId" value={userId} />
        <input type="hidden" name="idempotencyKey" value={keyValue} />
        <div className="ws-check ws-form__wide">
          <input id={`${id}-enabled`} name="enabled" type="checkbox" defaultChecked={current?.enabled ?? true} />
          <label htmlFor={`${id}-enabled`}>{m.enabled}</label>
        </div>
        <div className="ws-field">
          <label htmlFor={`${id}-frequency`}>{m.frequency}</label>
          <select id={`${id}-frequency`} name="frequency" defaultValue={current?.frequency ?? "DAILY"}>
            <option value="DAILY">{m.daily}</option>
            <option value="WEEKDAYS">{m.weekdays}</option>
          </select>
        </div>
        <div className="ws-field">
          <label htmlFor={`${id}-time`}>{m.sendTime}</label>
          <Input id={`${id}-time`} name="localSendTime" type="time" required defaultValue={current?.local_send_time.slice(0, 5) ?? "08:00"} />
        </div>
        <div className="ws-field">
          <label htmlFor={`${id}-zone`}>{m.timeZone}</label>
          <select id={`${id}-zone`} name="timeZone" defaultValue={current?.time_zone ?? "Africa/Casablanca"}>
            {[...new Set([current?.time_zone ?? "Africa/Casablanca", ...FOLLOWUP_TIME_ZONES])].map((zone) => <option key={zone} value={zone}>{zone}</option>)}
          </select>
        </div>
        <div className="ws-field">
          <label htmlFor={`${id}-locale`}>{m.language}</label>
          <select id={`${id}-locale`} name="notificationLocale" defaultValue={current?.locale ?? (locale === "ar" ? "ar-MA" : "fr-MA")}>
            <option value="fr-MA">{m.french}</option>
            <option value="ar-MA">{m.arabic}</option>
          </select>
        </div>
        <div className="ws-field ws-form__wide">
          <label htmlFor={`${id}-reason`}>{m.reason}</label>
          <input id={`${id}-reason`} name="changeReason" required minLength={3} maxLength={1000} aria-describedby={`${id}-reason-help`} defaultValue={locale === "ar" ? "ضبط ملخصي اليومي" : "Réglage de mon résumé quotidien"} />
          <small id={`${id}-reason-help`}>
            {m.reasonHelp}
          </small>
        </div>
        <div className="ws-form__foot">
          <Button type="submit" disabled={pending} className="min-h-11 w-full sm:w-auto">
            {pending ? m.saving : m.save}
          </Button>
          <Feedback state={state} m={m} />
        </div>
      </form>
      </section>
  );
}

function DigestCard({ digest, locale, m }: { digest: FranchiseDigestDashboard["digests"][number]; locale: Locale; m: FranchiseDigestMessages }) {
  const s = digest.metrics_snapshot;
  return (
    <article>
      <div className="ws-cards__head">
        <div>
          <h3>
            <time dateTime={digest.digest_date}>{humanizeIsoDatesInText(digest.digest_date, locale)}</time>
          </h3>
          <p>
            {m.generated}: {dateTime(digest.generated_at)}
          </p>
        </div>
        <span className="client-status-chip" data-tone="violet">{digest.locale === "ar-MA" ? m.arabic : m.french}</span>
      </div>
      
      <dl className="ws-lines">
        <Metric label={m.prospects} value={number(s.crm.total_prospects, locale)} />
        <Metric label={m.clients} value={number(s.crm.client_prospects, locale)} />
        <Metric label={m.providers} value={number(s.crm.provider_prospects, locale)} />
        <Metric label={m.overdueFollowups} value={number(s.followups.overdue, locale)} />
        <Metric label={m.nextFollowups} value={number(s.followups.next_24_hours, locale)} />
        <Metric label={m.score} value={formatBasisPoints(s.performance.global_score_basis_points, locale)} />
        <Metric label={m.libraryScore} value={formatBasisPoints(s.performance.library_quality_score_basis_points, locale)} />
        <Metric label={m.health} value={m.healthLabels[s.performance.health_suggestion as keyof typeof m.healthLabels] ?? s.performance.health_suggestion} />
        <Metric label={m.alerts} value={number(s.alerts.open_total, locale)} />
        <Metric label={m.criticalAlerts} value={number(s.alerts.critical, locale)} />
        <Metric label={m.objectives} value={number(s.objectives.active, locale)} />
        <Metric label={m.overdueObjectives} value={number(s.objectives.overdue, locale)} />
        <Metric label={m.dueToday} value={number(s.objectives.due_today, locale)} />
      </dl>
    </article>
  );
}
