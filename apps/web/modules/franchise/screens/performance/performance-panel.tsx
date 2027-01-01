"use client";
import { Activity,Gauge,History,UserPlus,Users } from "lucide-react";
import { useActionState,useId,type ReactNode } from "react";
import { ACTIVITY_TYPES,formatBasisPoints,nextPipelineStage,PIPELINE_STAGES,type FranchiseCrmDashboard } from "@/modules/franchise/data/crm/model";
import { requireCommandKey } from "@/modules/franchise/screens/command-key";
import { franchiseOperatorLabel } from "@/modules/admin/data/spaces/franchise-presentation";
import { isDirectoryFixture,organizationDisplayLabel,personDisplayLabel } from "@/modules/shared/lib/directory-presentation";
import { formatCivilDay,formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceHeading,type WorkspaceTone } from "@/modules/shared/ui/workspace-figures";
import { advancePipeline,createProspect,recordActivity,recordSnapshot,type FranchiseCrmActionState } from "./actions";
import { localizeFranchiseCrmValue,type FranchiseCrmMessages } from "./messages";

const idle: FranchiseCrmActionState = { status: "idle" };
type Franchise = FranchiseCrmDashboard["franchises"][number];
type Prospect = FranchiseCrmDashboard["prospects"][number];

const sourceOptions = {
  fr: [
    { value: "DIRECT", label: "Contact direct" },
    { value: "REFERRAL", label: "Recommandation" },
    { value: "EVENT", label: "Événement" },
    { value: "WEB", label: "Site Matricia" },
  ],
  ar: [
    { value: "DIRECT", label: "تواصل مباشر" },
    { value: "REFERRAL", label: "توصية" },
    { value: "EVENT", label: "فعالية" },
    { value: "WEB", label: "موقع Matricia" },
  ],
} as const;
const reasonOptions = {
  fr: [
    { value: "CONTACT_CONFIRMED", label: "Contact confirmé" },
    { value: "INFORMATION_COMPLETED", label: "Informations complétées" },
    { value: "ELIGIBILITY_CONFIRMED", label: "Éligibilité confirmée" },
    { value: "PROSPECT_AGREEMENT", label: "Accord du prospect" },
  ],
  ar: [
    { value: "CONTACT_CONFIRMED", label: "تم تأكيد التواصل" },
    { value: "INFORMATION_COMPLETED", label: "اكتملت المعلومات" },
    { value: "ELIGIBILITY_CONFIRMED", label: "تم تأكيد الأهلية" },
    { value: "PROSPECT_AGREEMENT", label: "موافقة العميل المحتمل" },
  ],
} as const;

function Foot({ state, m, pending, label }: { state: FranchiseCrmActionState; m: FranchiseCrmMessages; pending: boolean; label: string }) {
  const failure = state.status === "error" ? (state.reason === "VALIDATION" ? m.validation : state.reason === "FORBIDDEN" ? m.forbidden : state.reason === "CONFLICT" ? m.conflict : m.failed) : "";
  return (
    <div className="ws-form__foot">
      <Button type="submit" disabled={pending} className="min-h-11">
        {pending ? m.pending : label}
      </Button>
      <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className="ws-form__status">
        {state.status === "success" ? m.success : failure}
      </p>
    </div>
  );
}
function Hidden({ locale, keyValue }: { locale: Locale; keyValue: string }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
    </>
  );
}
function Datum({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd dir="auto">{value}</dd>
    </div>
  );
}
function Section({ title, detail, id, Icon, tone, children }: { title: string; detail?: string | undefined; id: string; Icon: typeof Users; tone?: WorkspaceTone; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="ws-panel">
      <WorkspaceHeading id={id} Icon={Icon} tone={tone ?? "violet"} title={title} detail={detail} />
      {children}
    </section>
  );
}
const realProspects = (d: FranchiseCrmDashboard) => d.prospects.filter((p) => !isDirectoryFixture({ displayName: p.displayName, email: p.contactEmail, organizationName: p.organizationName }));
const prospectName = (p: Prospect, locale: Locale) => personDisplayLabel({ displayName: p.displayName, email: p.contactEmail }, locale);
const territoryName = (f: Franchise, locale: Locale) => (f.territory ? (locale === "ar" ? f.territory.nameAr : f.territory.nameFr) : franchiseOperatorLabel(f.operatorCode, locale));

/** Prospects of the mandate, what was done with each of them, and the measures recorded by hand. */
export function FranchisePerformancePanel({ dashboard: d, locale, m, keys }: { dashboard: FranchiseCrmDashboard; locale: Locale; m: FranchiseCrmMessages; keys: Record<string, string> }) {
  const prefix = useId(),
    ar = locale === "ar";
  const prospects = realProspects(d);
  const writable = d.franchises.filter((f) => f.canWrite);
  const events = prospects.flatMap((p) => p.pipelineEvents.map((event) => ({ ...event, name: prospectName(p, locale) }))).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  return (
    <div className="client-stack">
      {d.canWrite && writable.length > 0 ? (
        <Section title={m.newProspect} detail={m.territoryControlText} id={`${prefix}-new`} Icon={UserPlus}>
          {writable.map((f) =>
            f.territory ? (
              <ProspectForm key={f.id} franchise={f} titled={writable.length > 1} userId={d.currentUserId} locale={locale} m={m} keyValue={requireCommandKey(keys[`create:${f.id}`])} />
            ) : (
              <p key={f.id} className="client-access-note">
                {m.unknownTerritory}
              </p>
            ),
          )}
        </Section>
      ) : null}
      <Section title={m.prospects} detail={prospects.length ? undefined : m.empty} id={`${prefix}-prospects`} Icon={Users} tone="coral">
        {prospects.length ? (
          <ul className="ws-cards" data-wide>
            {prospects.map((p) => (
              <ProspectCard
                key={p.id}
                prospect={p}
                locale={locale}
                m={m}
                canWrite={d.franchises.find((f) => f.id === p.franchiseId)?.canWrite ?? false}
                activityKey={requireCommandKey(keys[`activity:${p.id}`])}
                advanceKey={requireCommandKey(keys[`advance:${p.id}`])}
              />
            ))}
          </ul>
        ) : null}
        {events.length ? (
          <details className="ws-more">
            <summary>{ar ? "سجل انتقالات المسار" : "Historique du pipeline"}</summary>
            <ol className="ws-lines ws-lines--list">
              {events.map((event) => (
                <li key={event.id}>
                  <span>
                    {event.name}
                    <small>
                      <time dateTime={event.occurredAt}>{formatDateTimeCasablanca(event.occurredAt, locale)}</time>
                    </small>
                  </span>
                  <span>{m.pipeline[event.to]}</span>
                </li>
              ))}
            </ol>
          </details>
        ) : null}
      </Section>
      <Section title={m.performance} detail={m.performanceNote} id={`${prefix}-performance`} Icon={Activity} tone="mint">
        {d.franchises.map((f) => (
          <PerformanceCard key={f.id} franchise={f} titled={d.franchises.length > 1} dashboard={d} locale={locale} m={m} />
        ))}
      </Section>
      {d.snapshots.length ? (
        <Section title={ar ? "سجل نتائج الأداء" : "Historique des scores"} id={`${prefix}-snapshot-history`} Icon={History} tone="peach">
          <ol className="ws-lines ws-lines--list">
            {d.snapshots.map((snapshot) => {
              const franchise = d.franchises.find((item) => item.id === snapshot.franchiseId);
              return (
                <li key={snapshot.id}>
                  <span>
                    {formatCivilDay(snapshot.periodStart, locale)} — {formatCivilDay(snapshot.periodEnd, locale)}
                    <small>
                      {d.franchises.length > 1 && franchise ? `${territoryName(franchise, locale)} · ` : ""}
                      {m.healthLabels[snapshot.healthSuggestion]}
                    </small>
                  </span>
                  <strong>{formatBasisPoints(snapshot.globalScoreBps, locale)}</strong>
                </li>
              );
            })}
          </ol>
        </Section>
      ) : null}
      {d.canRecordPerformance && d.metrics.length ? (
        <Section title={m.recordSnapshot} id={`${prefix}-snapshot`} Icon={Gauge}>
          {d.franchises.map((f) => (
            <SnapshotForm key={f.id} franchise={f} titled={d.franchises.length > 1} metrics={d.metrics} locale={locale} m={m} keyValue={requireCommandKey(keys[`snapshot:${f.id}`])} />
          ))}
        </Section>
      ) : null}
    </div>
  );
}

function ProspectForm({ franchise: f, titled, userId, locale, m, keyValue }: { franchise: Franchise; titled: boolean; userId: string; locale: Locale; m: FranchiseCrmMessages; keyValue: string }) {
  const id = useId(),
    [state, action, pending] = useActionState(createProspect, idle);
  if (!f.territory) return null;
  return (
    <details className="ws-more" open={state.status !== "idle"}>
      <summary>{titled ? `${m.newProspect} · ${territoryName(f, locale)}` : m.newProspect}</summary>
      <form action={action} className="ws-form">
        <Hidden locale={locale} keyValue={keyValue} />
        <input type="hidden" name="franchiseId" value={f.id} />
        <input type="hidden" name="territoryVersionId" value={f.territory.id} />
        <input type="hidden" name="ownerUserId" value={userId} />
        <WorkspaceField id={`${id}-name`} label={m.name}>
          <Input id={`${id}-name`} name="displayName" required minLength={2} maxLength={200} />
        </WorkspaceField>
        <WorkspaceField id={`${id}-type`} label={locale === "ar" ? "الصفة" : "Il deviendrait"}>
          <select id={`${id}-type`} name="prospectType">
            <option value="CLIENT">{m.client}</option>
            <option value="PROVIDER">{m.provider}</option>
          </select>
        </WorkspaceField>
        <WorkspaceField id={`${id}-email`} label={m.email}>
          <Input id={`${id}-email`} name="contactEmail" type="email" required dir="ltr" />
        </WorkspaceField>
        <WorkspaceField id={`${id}-org`} label={m.organization}>
          <Input id={`${id}-org`} name="organizationName" maxLength={200} />
        </WorkspaceField>
        <WorkspaceField id={`${id}-source`} label={m.source}>
          <select id={`${id}-source`} name="sourceCode" defaultValue="DIRECT">
            {sourceOptions[locale].map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </WorkspaceField>
        <WorkspaceField id={`${id}-followup`} label={m.followup}>
          <Input id={`${id}-followup`} name="nextFollowupAt" type="datetime-local" />
        </WorkspaceField>
        <Foot state={state} m={m} pending={pending} label={m.create} />
      </form>
    </details>
  );
}

function ProspectCard({ prospect: p, locale, m, canWrite, activityKey, advanceKey }: { prospect: Prospect; locale: Locale; m: FranchiseCrmMessages; canWrite: boolean; activityKey: string; advanceKey: string }) {
  const ar = locale === "ar",
    next = nextPipelineStage(p.stage),
    step = PIPELINE_STAGES.indexOf(p.stage) + 1;
  const progress = ar ? `المرحلة ${step} من ${PIPELINE_STAGES.length}: ${m.pipeline[p.stage]}` : `Étape ${step} sur ${PIPELINE_STAGES.length} : ${m.pipeline[p.stage]}`;
  return (
    <li>
      <div className="ws-cards__head">
        <h3>{prospectName(p, locale)}</h3>
        <span className="client-status-chip">{p.type === "CLIENT" ? m.client : m.provider}</span>
      </div>
      <small>
        {p.organizationName ? `${organizationDisplayLabel(p.organizationName, locale)} · ` : ""}
        <bdi dir="ltr">{p.contactEmail}</bdi>
      </small>
      <p>{progress}</p>
      <progress className="ws-meter" aria-label={progress} value={step} max={PIPELINE_STAGES.length} />
      <p>
        {m.followup} : {p.nextFollowupAt ? formatDateTimeCasablanca(p.nextFollowupAt, locale) : ar ? "غير محددة" : "non prévue"}
      </p>
      {p.activities.length ? (
        <details className="ws-more">
          <summary>{m.activities}</summary>
          <ul className="ws-lines ws-lines--list">
            {p.activities.map((a) => (
              <li key={a.id}>
                <span>
                  {a.summary}
                  <small>
                    {localizeFranchiseCrmValue(locale, "activity", a.type)} · <time dateTime={a.occurredAt}>{formatDateTimeCasablanca(a.occurredAt, locale)}</time>
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {canWrite ? (
        <>
          <ActivityForm prospectId={p.id} locale={locale} m={m} keyValue={activityKey} />
          {next ? <AdvanceForm prospect={p} next={next} locale={locale} m={m} keyValue={advanceKey} /> : <p className="client-access-note">{m.pipelineComplete}</p>}
        </>
      ) : null}
    </li>
  );
}

function ActivityForm({ prospectId, locale, m, keyValue }: { prospectId: string; locale: Locale; m: FranchiseCrmMessages; keyValue: string }) {
  const id = useId(),
    [state, action, pending] = useActionState(recordActivity, idle);
  return (
    <details className="ws-more">
      <summary>{m.activity}</summary>
      <form action={action} className="ws-form">
        <Hidden locale={locale} keyValue={keyValue} />
        <input type="hidden" name="prospectId" value={prospectId} />
        <WorkspaceField id={`${id}-type`} label={m.activityType}>
          <select id={`${id}-type`} name="activityType">
            {ACTIVITY_TYPES.map((x) => (
              <option key={x} value={x}>
                {localizeFranchiseCrmValue(locale, "activity", x)}
              </option>
            ))}
          </select>
        </WorkspaceField>
        <WorkspaceField id={`${id}-at`} label={m.occurredAt}>
          <Input id={`${id}-at`} name="occurredAt" type="datetime-local" required />
        </WorkspaceField>
        <WorkspaceField id={`${id}-summary`} label={m.summary} wide>
          <textarea id={`${id}-summary`} name="summary" required minLength={3} maxLength={2000} rows={3} />
        </WorkspaceField>
        <WorkspaceField id={`${id}-evidence`} label={m.evidence}>
          <Input id={`${id}-evidence`} name="evidenceReference" maxLength={500} />
        </WorkspaceField>
        <WorkspaceField id={`${id}-followup`} label={m.followup}>
          <Input id={`${id}-followup`} name="nextFollowupAt" type="datetime-local" />
        </WorkspaceField>
        <Foot state={state} m={m} pending={pending} label={m.record} />
      </form>
    </details>
  );
}

function AdvanceForm({ prospect: p, next, locale, m, keyValue }: { prospect: Prospect; next: (typeof PIPELINE_STAGES)[number]; locale: Locale; m: FranchiseCrmMessages; keyValue: string }) {
  const id = useId(),
    [state, action, pending] = useActionState(advancePipeline, idle);
  return (
    <details className="ws-more">
      <summary>
        {m.advance} : {m.pipeline[next]}
      </summary>
      <form action={action} className="ws-form">
        <Hidden locale={locale} keyValue={keyValue} />
        <input type="hidden" name="prospectId" value={p.id} />
        <input type="hidden" name="toStage" value={next} />
        <input type="hidden" name="rowVersion" value={p.rowVersion} />
        <WorkspaceField id={`${id}-reason`} label={m.reasonCode}>
          <select id={`${id}-reason`} name="reasonCode">
            {reasonOptions[locale].map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </WorkspaceField>
        <WorkspaceField id={`${id}-evidence`} label={m.evidence}>
          <Input id={`${id}-evidence`} name="evidenceReference" maxLength={500} />
        </WorkspaceField>
        <Foot state={state} m={m} pending={pending} label={m.advance} />
      </form>
    </details>
  );
}

function alertLabel(d: FranchiseCrmDashboard, a: FranchiseCrmDashboard["alerts"][number], locale: Locale): string {
  const metric = d.metrics.find((x) => x.code === a.metricCode);
  return metric ? (locale === "ar" ? metric.labelAr : metric.labelFr) : localizeFranchiseCrmValue(locale, "alertType", a.type);
}

function PerformanceCard({ franchise: f, titled, dashboard: d, locale, m }: { franchise: Franchise; titled: boolean; dashboard: FranchiseCrmDashboard; locale: Locale; m: FranchiseCrmMessages }) {
  const s = d.snapshots.find((x) => x.franchiseId === f.id),
    alerts = d.alerts.filter((x) => x.franchiseId === f.id),
    objectives = d.objectives.filter((x) => x.franchiseId === f.id);
  return (
    <div className="client-stack">
      {titled ? <h3>{territoryName(f, locale)}</h3> : null}
      {s ? (
        <dl className="ws-lines">
          <Datum label={m.globalScore} value={formatBasisPoints(s.globalScoreBps, locale)} />
          <Datum label={m.libraryScore} value={formatBasisPoints(s.libraryQualityScoreBps, locale)} />
          <Datum label={m.health} value={m.healthLabels[s.healthSuggestion]} />
          <Datum label={m.period} value={`${formatCivilDay(s.periodStart, locale)} — ${formatCivilDay(s.periodEnd, locale)}`} />
          {Object.entries(s.axisScores).map(([axis, score]) => (
            <Datum key={axis} label={localizeFranchiseCrmValue(locale, "axis", axis)} value={formatBasisPoints(score, locale)} />
          ))}
        </dl>
      ) : (
        <p className="client-access-note">{m.noSnapshots}</p>
      )}
      <h4>{m.objectives}</h4>
      {objectives.length ? (
        <ul className="ws-lines ws-lines--list">
          {objectives.map((o) => (
            <li key={o.id}>
              <span>
                {locale === "ar" ? o.titleAr : o.titleFr}
                <small>
                  {m.current} : {o.currentValue} · {m.target} : {o.targetValue}
                </small>
              </span>
              <span className="client-status-chip" data-tone={o.status === "CANCELLED" ? "coral" : "mint"}>
                {localizeFranchiseCrmValue(locale, "objectiveStatus", o.status)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="client-access-note">{m.noObjectives}</p>
      )}
      <h4>{m.alerts}</h4>
      {alerts.length ? (
        <ul className="ws-lines ws-lines--list">
          {alerts.map((a) => (
            <li key={a.id}>
              <span>
                {alertLabel(d, a, locale)}
                <small>{locale === "ar" ? a.explanationAr : a.explanationFr}</small>
              </span>
              <span className="client-status-chip" data-tone={a.status === "RESOLVED" ? "mint" : a.severity === "CRITICAL" ? "coral" : "peach"}>
                {a.status === "RESOLVED" ? localizeFranchiseCrmValue(locale, "alertStatus", a.status) : localizeFranchiseCrmValue(locale, "severity", a.severity)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="client-access-note">{m.noAlerts}</p>
      )}
    </div>
  );
}

function SnapshotForm({ franchise: f, titled, metrics, locale, m, keyValue }: { franchise: Franchise; titled: boolean; metrics: FranchiseCrmDashboard["metrics"]; locale: Locale; m: FranchiseCrmMessages; keyValue: string }) {
  const id = useId(),
    ar = locale === "ar",
    [state, action, pending] = useActionState(recordSnapshot, idle);
  return (
    <details className="ws-more">
      <summary>{titled ? `${m.recordSnapshot} · ${territoryName(f, locale)}` : m.recordSnapshot}</summary>
      <form action={action} className="ws-form">
        <Hidden locale={locale} keyValue={keyValue} />
        <input type="hidden" name="franchiseId" value={f.id} />
        <input type="hidden" name="modelVersion" value="P10-V1" />
        <WorkspaceField id={`${id}-metric`} label={m.metric} wide>
          <select id={`${id}-metric`} name="metricVersionId">
            {metrics.map((x) => (
              <option key={x.id} value={x.id}>
                {ar ? x.labelAr : x.labelFr}
              </option>
            ))}
          </select>
        </WorkspaceField>
        <WorkspaceField id={`${id}-start`} label={ar ? "من" : "Du"}>
          <Input id={`${id}-start`} name="periodStart" type="date" required />
        </WorkspaceField>
        <WorkspaceField id={`${id}-end`} label={ar ? "إلى" : "Au"}>
          <Input id={`${id}-end`} name="periodEnd" type="date" required />
        </WorkspaceField>
        <WorkspaceField id={`${id}-num`} label={m.numerator}>
          <Input id={`${id}-num`} name="numerator" inputMode="numeric" pattern="[0-9]+" required dir="ltr" />
        </WorkspaceField>
        <WorkspaceField id={`${id}-den`} label={m.denominator}>
          <Input id={`${id}-den`} name="denominator" inputMode="numeric" pattern="[0-9]+" required dir="ltr" />
        </WorkspaceField>
        <WorkspaceField id={`${id}-ref`} label={ar ? "مرجع الإثبات" : "Référence du justificatif"} wide>
          <Input id={`${id}-ref`} name="evidenceReference" required maxLength={500} />
        </WorkspaceField>
        <Foot state={state} m={m} pending={pending} label={m.submit} />
      </form>
    </details>
  );
}
