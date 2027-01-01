"use client";
import { History,ListChecks,Timer,UserCog } from "lucide-react";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { requireCommandKey } from "@/modules/franchise/screens/command-key";
import { useActionState,useId } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import type { FollowupDashboard } from "@/modules/franchise/data/followups/model";
import { FOLLOWUP_CADENCE_KEYS,FOLLOWUP_STAGES,FOLLOWUP_TIME_ZONES,followupCadenceOf,followupJobIsPending } from "@/modules/franchise/data/followups/model";
import { isDirectoryFixture,personDisplayLabel } from "@/modules/shared/lib/directory-presentation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { franchiseStageLabel } from "@/modules/franchise/data/spaces/labels";
import { configurePreference,decidePolicy,proposePolicy,type FollowupActionState } from "./actions";
import type { FollowupMessages } from "./messages";

const idle: FollowupActionState = { status: "idle" };

function stableStamp(value: string, locale: Locale) {
  return formatDateTimeCasablanca(value, locale);
}

function Feedback({ s, m }: { s: FollowupActionState; m: FollowupMessages }) {
  return s.status === "idle" ? null : (
    <p aria-live="polite" className={s.status === "success" ? "text-sm text-emerald-700" : "text-sm text-destructive"}>
      {s.status === "success" ? m.success : m.error}
    </p>
  );
}

export function FollowupPanel({
  dashboard: d,
  locale,
  m,
  keys,
}: {
  dashboard: FollowupDashboard;
  locale: Locale;
  m: FollowupMessages;
  keys: { propose: Record<string, string>; preference: Record<string, string>; decision: Record<string, string> };
}) {
  const [state, act, pending] = useActionState(proposePolicy, idle);
  const prefix = useId();
  return (
    <div className="client-stack">
      <WorkspaceDisclosure id="followup-rule" Icon={Timer} title={locale === "ar" ? "وتيرة التذكيرات" : "Rythme des relances"} detail={locale === "ar" ? "متى نذكّر جهة الاتصال، وكم مرة في الأسبوع." : "Quand rappeler un contact, et combien de fois par semaine."}>
        {d.franchises
          .filter((f) => f.canWrite)
          .map((f) => (
            <form action={act} key={f.id} className="ws-form">
              <input type="hidden" name="uiLocale" value={locale} />
              <input type="hidden" name="franchiseId" value={f.id} />
              <input type="hidden" name="idempotencyKey" value={requireCommandKey(keys.propose[f.id])} />
              <fieldset className="ws-form__wide">
                <legend>{m.stages}</legend>
                <div className="ws-checks">
                  {FOLLOWUP_STAGES.map((s) => (
                    <label key={s} className="ws-check">
                      <input type="checkbox" name="eligibleStages" value={s} defaultChecked={s !== "RFQ_STARTED"} />
                      <span>{franchiseStageLabel(s, locale)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="ws-field ws-form__wide">
                <label htmlFor={`${prefix}-cadence-${f.id}`}>{m.cadence}</label>
                <select
                  id={`${prefix}-cadence-${f.id}`}
                  name="cadence"
                  required
                  defaultValue={activeCadence(d, f.id)}
                  aria-describedby={`${prefix}-cadence-hint-${f.id}`}
                >
                  {FOLLOWUP_CADENCE_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {m.cadenceOptions[key]}
                    </option>
                  ))}
                </select>
                <small id={`${prefix}-cadence-hint-${f.id}`}>
                  {m.cadenceHint}
                </small>
              </div>
              <Field id={`${prefix}-weekly-${f.id}`} name="maximumRemindersPer7Days" label={m.weeklyLimit} type="number" defaultValue="3" min={1} max={8} />
              <Field id={`${prefix}-from-${f.id}`} name="effectiveFrom" label={`${m.effectiveFrom} · Africa/Casablanca`} type="datetime-local" />
              <Field id={`${prefix}-until-${f.id}`} name="effectiveUntil" label={`${m.effectiveUntil} · Africa/Casablanca`} type="datetime-local" required={false} />
              <Field id={`${prefix}-reason-${f.id}`} name="changeReason" label={m.reason} />
              <Button disabled={pending}>
                {pending ? m.pending : m.propose}
              </Button>
              <Feedback s={state} m={m} />
            </form>
          ))}
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="followup-contacts" Icon={UserCog} tone="peach" title={locale === "ar" ? "تفضيلات كل جهة اتصال" : "Préférences de chaque contact"} detail={locale === "ar" ? "الموافقة، ساعات الهدوء والحد الأسبوعي." : "Accord, heures calmes et nombre maximal par semaine."}>
        <PagedList as="div" pageSize={8} locale={locale} label={m.prospects} className="client-stack" items={d.prospects
            .filter((p) => !isDirectoryFixture({ displayName: p.displayName }))
            .map((p) => (
              <Preference key={p.id} p={p} locale={locale} m={m} keyValue={requireCommandKey(keys.preference[p.id])} />
            ))} />
      </WorkspaceDisclosure>
      <section className="client-card" aria-labelledby="followup-jobs">
        <WorkspaceHeading id="followup-jobs" Icon={History} tone="mint" title={locale === "ar" ? "آخر التذكيرات" : "Dernières relances envoyées"} {...(d.jobs.length ? {} : { detail: locale === "ar" ? "لم يُرسل أي تذكير بعد." : "Aucune relance envoyée pour le moment." })} />
        <PagedList pageSize={8} locale={locale} label={m.jobs} className="client-feed" items={d.jobs.map((j) => (
          <li key={j.id}>
            <span>
              <strong>{locale === "ar" ? `التذكير ${j.reminderOrdinal}` : `Rappel n° ${j.reminderOrdinal}`}</strong>
              <small>{j.attemptCount === 1 ? m.attemptOne : m.attemptMany.replace("{count}", String(j.attemptCount))} · {followupJobIsPending(j.status) ? <time dateTime={j.nextAttemptAt}>{m.next}: {stableStamp(j.nextAttemptAt, locale)}</time> : m.done}</small>
            </span>
            <span className="client-status-chip" data-tone="sky">{m.jobStatusLabels[j.status as keyof typeof m.jobStatusLabels] ?? workflowStatusLabel(j.status, locale)}</span>
          </li>
        ))} />
      </section>
      {d.canApprove ? (
        <section className="client-card" aria-labelledby="followup-decisions">
          <WorkspaceHeading id="followup-decisions" Icon={ListChecks} tone="coral" title={locale === "ar" ? "وتيرة بانتظار قراركم" : "Rythmes à valider"} />
          {d.policies
            .filter((p) => p.status === "PENDING_APPROVAL" && p.proposedBy !== d.currentUserId)
            .map((p) => (
              <Decision key={p.id} id={p.id} locale={locale} m={m} keyValue={requireCommandKey(keys.decision[p.id])} />
            ))}
        </section>
      ) : null}
    </div>
  );
}

function Field({
  id,
  name,
  label,
  type = "text",
  defaultValue,
  required = true,
  min,
  max,
}: {
  id: string;
  name: string;
  label: string;
  type?: string;
  defaultValue?: string;
  required?: boolean;
  min?: number;
  max?: number;
}) {
  return (
    <div className="ws-field">
      <label htmlFor={id}>{label}</label>
      <Input id={id} name={name} type={type} defaultValue={defaultValue} required={required} min={min} max={max} />
    </div>
  );
}

function Preference({ p, locale, m, keyValue }: { p: FollowupDashboard["prospects"][number]; locale: Locale; m: FollowupMessages; keyValue: string }) {
  const [s, a, b] = useActionState(configurePreference, idle);
  const id = useId();
  return (
    <details className="ws-more franchise-preference">
      <summary>
        {personDisplayLabel({ displayName: p.displayName }, locale)}
        <small>
          {p.preference
            ? locale === "ar"
              ? `${p.preference.weeklyLimit} تذكيرات أسبوعياً كحد أقصى`
              : `${p.preference.weeklyLimit} relances au plus par semaine`
            : locale === "ar"
              ? "إعدادات افتراضية"
              : "Réglages par défaut"}
        </small>
      </summary>
      <form action={a} className="ws-form">
        <input type="hidden" name="uiLocale" value={locale} />
        <input type="hidden" name="prospectId" value={p.id} />
        <input type="hidden" name="idempotencyKey" value={keyValue} />
        <label className="ws-check">
          <input type="checkbox" name="contactAllowed" defaultChecked={p.preference?.contactAllowed ?? false} />
          {m.contactAllowed}
        </label>
        <label className="ws-check">
          <input type="checkbox" name="emailAllowed" defaultChecked={p.preference?.emailAllowed ?? false} />
          {m.emailAllowed}
        </label>
        <div className="ws-field">
            <label htmlFor={`${id}-tz`}>{m.timeZone}</label>
            <select id={`${id}-tz`} name="timeZone" defaultValue={p.preference?.timeZone ?? "Africa/Casablanca"}>
              {timeZoneOptions(p.preference?.timeZone).map((zone) => (
                <option key={zone} value={zone} dir="ltr">
                  {zone}
                </option>
              ))}
            </select>
          </div>
          <Field id={`${id}-limit`} name="maximumRemindersPer7Days" label={m.weeklyLimit} type="number" defaultValue={String(p.preference?.weeklyLimit ?? 3)} min={0} max={8} />
          <Field id={`${id}-start`} name="quietHoursStart" label={m.quietStart} type="time" defaultValue={p.preference?.quietStart?.slice(0, 5) ?? "20:00"} />
          <Field id={`${id}-end`} name="quietHoursEnd" label={m.quietEnd} type="time" defaultValue={p.preference?.quietEnd?.slice(0, 5) ?? "08:00"} />
          <label className="ws-field">
            {m.locale}
            <select name="notificationLocale" defaultValue={p.preference?.locale ?? locale}>
              <option value="fr">Français</option>
              <option value="ar">العربية</option>
            </select>
          </label>
          <Field id={`${id}-reason`} name="changeReason" label={m.reason} />
        <Button disabled={b}>
          {b ? m.pending : m.save}
        </Button>
        <Feedback s={s} m={m} />
      </form>
    </details>
  );
}

export function Decision({ id, locale, m, keyValue }: { id: string; locale: Locale; m: FollowupMessages; keyValue: string }) {
  const [s, a, b] = useActionState(decidePolicy, idle);
  const x = useId();
  return (
    <form action={a} className="ws-form">
      <input type="hidden" name="uiLocale" value={locale} />
      <input type="hidden" name="policyVersionId" value={id} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
      <Field id={x} name="reason" label={m.reason} />
      <Button name="decision" value="APPROVE" disabled={b}>
        {m.approve}
      </Button>
      <Button name="decision" value="REJECT" variant="destructive" disabled={b}>
        {m.reject}
      </Button>
      <Feedback s={s} m={m} />
    </form>
  );
}

/** Rythme actuellement en vigueur pour la franchise, ou le rythme standard. */
function activeCadence(d: FollowupDashboard, franchiseId: string) {
  const active = d.policies.find((p) => p.franchiseId === franchiseId && p.status === "ACTIVE");
  return (active && followupCadenceOf(active.reminderDelaysMinutes)) ?? "STANDARD";
}

/** Liste fermée ; une valeur historique hors liste reste sélectionnable pour ne pas être perdue. */
function timeZoneOptions(current: string | undefined): readonly string[] {
  return current && !(FOLLOWUP_TIME_ZONES as readonly string[]).includes(current) ? [current, ...FOLLOWUP_TIME_ZONES] : FOLLOWUP_TIME_ZONES;
}

