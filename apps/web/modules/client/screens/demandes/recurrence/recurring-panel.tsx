"use client";
import { formatCivilDay,formatDateCasablanca } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { useActionState,useEffect,useId,useRef,type FormEvent,type RefObject } from "react";
import { CalendarSync,Copy,Eye,FilePlus2 } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { canonicalRecurringPayload,purgeRecurringIdentity,resolveRecurringIdentity,type RecurringCommand } from "@/modules/client/data/recurring/command-identity";
import type { CommandIdentity } from "@/modules/client/data/recurring/contracts";
import type { RecurringDashboard,RecurringPlan } from "@/modules/client/data/recurring/model";
import { cloneRequestAction,createPlanAction,generateOccurrencesAction,transitionPlanAction,type RecurringActionState } from "./actions";
import type { ClientRecurringMessages } from "./messages";

const idle: RecurringActionState = { status: "idle" };
type Props = {
  dashboard: RecurringDashboard;
  locale: "fr" | "ar";
  messages: ClientRecurringMessages;
  today: string;
  horizon: string;
  identities: { clone: CommandIdentity; create: CommandIdentity; plans: Record<string, { transition: CommandIdentity; generate: CommandIdentity }> };
  canOpenNew?: boolean;
  selectedQuery?: string;
};

function useCommandIdentity(action: RecurringCommand, state: RecurringActionState, fallback: CommandIdentity) {
  const idempotency = useRef<HTMLInputElement>(null),
    correlation = useRef<HTMLInputElement>(null),
    submitted = useRef(fallback.idempotencyKey);
  function onSubmitCapture(event: FormEvent<HTMLFormElement>) {
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const button = submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement ? submitter : null;
    const freshIdentity = { idempotencyKey: crypto.randomUUID(), correlationId: crypto.randomUUID() };
    const identity = resolveRecurringIdentity(window.sessionStorage, action, canonicalRecurringPayload(new FormData(event.currentTarget), button), freshIdentity);
    submitted.current = identity.idempotencyKey;
    if (idempotency.current) idempotency.current.value = identity.idempotencyKey;
    if (correlation.current) correlation.current.value = identity.correlationId;
  }
  useEffect(() => {
    if (state.status === "success") purgeRecurringIdentity(window.sessionStorage, action, submitted.current);
  }, [action, state.status]);
  return { idempotency, correlation, onSubmitCapture };
}

function IdentityFields({
  locale,
  identity,
  refs: { idempotency, correlation },
}: {
  locale: "fr" | "ar";
  identity: CommandIdentity;
  refs: { idempotency: RefObject<HTMLInputElement | null>; correlation: RefObject<HTMLInputElement | null> };
}) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input ref={idempotency} type="hidden" name="idempotencyKey" defaultValue={identity.idempotencyKey} />
      <input ref={correlation} type="hidden" name="correlationId" defaultValue={identity.correlationId} />
    </>
  );
}

function Feedback({ state, messages }: { state: RecurringActionState; messages: ClientRecurringMessages }) {
  let text = "";
  if (state.status === "success")
    text =
      state.operation === "CLONED"
        ? messages.successClone
        : state.operation === "PLAN_CREATED"
          ? messages.successCreate
          : state.operation === "PLAN_TRANSITIONED"
            ? messages.successTransition
            : `${messages.successGenerate} ${messages.generatedCount} : ${state.generatedCount ?? 0}.`;
  if (state.status === "error")
    text =
      state.reason === "VALIDATION"
        ? messages.validation
        : state.reason === "UNAUTHENTICATED"
          ? messages.unauthenticated
          : state.reason === "FORBIDDEN"
            ? messages.forbidden
            : state.reason === "CONFLICT"
              ? messages.conflict
              : state.reason === "NOT_ELIGIBLE"
                ? messages.notEligible
                : state.reason === "NOT_ACTIVE"
                  ? messages.notActive
                  : state.reason === "INVALID_TRANSITION"
                    ? messages.invalidTransition
                    : state.reason === "BOUNDS_EXCEEDED"
                      ? messages.bounds
                      : messages.unavailable;
  return (
    <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className="ws-form__status">
      {text}
    </p>
  );
}

function RequestOptions({ dashboard, messages }: { dashboard: RecurringDashboard; messages: ClientRecurringMessages }) {
  return (
    <>
      {dashboard.requests
        .filter((request) => request.canManage)
        .map((request) => (
          <option key={request.id} value={request.id}>
            {request.description} · {messages.version} {request.versionNumber} · {messages.requestStatuses[request.status]}
          </option>
        ))}
    </>
  );
}
function displayDate(value: string, locale: "fr" | "ar") {
  return formatCivilDay(value, locale);
}

export function RecurringPanel({ dashboard, locale, messages, today, horizon, identities, canOpenNew = true, selectedQuery = "" }: Props) {
  const prefix = useId(),
    [cloneState, cloneAction, clonePending] = useActionState(cloneRequestAction, idle),
    [createState, createAction, createPending] = useActionState(createPlanAction, idle);
  const cloneIdentity = useCommandIdentity("CLONE_REQUEST", cloneState, identities.clone),
    createIdentity = useCommandIdentity("CREATE_PLAN", createState, identities.create);
  return (
    <div className="client-stack">
      {!dashboard.access.canManage ? <WorkspaceEmpty Icon={Eye} title={messages.readOnlyTitle} detail={messages.readOnly} /> : null}
      {!dashboard.access.canManage || !canOpenNew ? null : dashboard.requests.filter((request) => request.canManage).length === 0 ? (
        <WorkspaceEmpty Icon={FilePlus2} title={messages.emptyRequests}>
          <Link className="admin-primary-cta" href={`/${locale}/client/demandes/nouvelle${selectedQuery}`}>
            {locale === "ar" ? "إنشاء طلب" : "Créer une demande"}
          </Link>
        </WorkspaceEmpty>
      ) : (
        <>
          <section className="client-card client-stack" aria-labelledby={`${prefix}-clone-title`}>
            <WorkspaceHeading id={`${prefix}-clone-title`} Icon={Copy} tone="violet" title={messages.cloneTitle} detail={messages.cloneDescription} />
            <form action={cloneAction} onSubmitCapture={cloneIdentity.onSubmitCapture} className="ws-form">
              <IdentityFields locale={locale} identity={identities.clone} refs={cloneIdentity} />
              <WorkspaceField id={`${prefix}-source`} label={messages.sourceRequest} wide>
                <select id={`${prefix}-source`} name="sourceRequestId" required>
                  <option value="">—</option>
                  <RequestOptions dashboard={dashboard} messages={messages} />
                </select>
              </WorkspaceField>
              <WorkspaceField id={`${prefix}-clone-date`} label={`${messages.desiredDate} (${messages.optional.toLowerCase()})`}>
                <input id={`${prefix}-clone-date`} name="desiredDate" type="date" dir="ltr" />
              </WorkspaceField>
              <WorkspaceField id={`${prefix}-clone-reason`} label={messages.reason} wide>
                <textarea rows={3} id={`${prefix}-clone-reason`} name="reason" required minLength={3} maxLength={500} />
              </WorkspaceField>
              <button type="submit" disabled={clonePending} className="admin-primary-cta">
                {clonePending ? messages.clonePending : messages.clone}
              </button>
              <Feedback state={cloneState} messages={messages} />
              {cloneState.status === "success" && cloneState.requestId ? (
                <Link className="client-text-link" href={`/${locale}/client/demandes/${cloneState.requestId}${selectedQuery}`}>
                  {messages.viewDraft}
                </Link>
              ) : null}
            </form>
          </section>
          <section className="client-card client-stack" aria-labelledby={`${prefix}-create-title`}>
            <WorkspaceHeading id={`${prefix}-create-title`} Icon={CalendarSync} tone="mint" title={messages.createTitle} detail={messages.createDescription} />
            <form action={createAction} onSubmitCapture={createIdentity.onSubmitCapture} className="ws-form">
              <IdentityFields locale={locale} identity={identities.create} refs={createIdentity} />
              <WorkspaceField id={`${prefix}-template`} label={messages.templateRequest} wide>
                <select id={`${prefix}-template`} name="templateRequestId" required>
                  <option value="">—</option>
                  <RequestOptions dashboard={dashboard} messages={messages} />
                </select>
              </WorkspaceField>
              <WorkspaceField id={`${prefix}-cadence`} label={messages.cadence}>
                <select id={`${prefix}-cadence`} name="cadence" required>
                  <option value="MONTHLY">{messages.cadences.MONTHLY}</option>
                  <option value="QUARTERLY">{messages.cadences.QUARTERLY}</option>
                  <option value="ANNUALLY">{messages.cadences.ANNUALLY}</option>
                </select>
              </WorkspaceField>
              <>
                <WorkspaceField id={`${prefix}-start`} label={messages.startsOn}>
                  <input id={`${prefix}-start`} name="startsOn" type="date" required dir="ltr" />
                </WorkspaceField>
                <WorkspaceField id={`${prefix}-end`} label={`${messages.endsOn} (${messages.optional.toLowerCase()})`}>
                  <input id={`${prefix}-end`} name="endsOn" type="date" dir="ltr" />
                </WorkspaceField>
              </>
              <WorkspaceField id={`${prefix}-create-reason`} label={messages.reason} wide>
                <textarea rows={3} id={`${prefix}-create-reason`} name="reason" required minLength={3} maxLength={500} />
              </WorkspaceField>
              <button type="submit" disabled={createPending} className="admin-primary-cta">
                {createPending ? messages.createPending : messages.createPlan}
              </button>
              <Feedback state={createState} messages={messages} />
            </form>
          </section>
        </>
      )}
      <section className="client-card client-stack" aria-labelledby={`${prefix}-plans`}>
        <WorkspaceHeading
          id={`${prefix}-plans`}
          Icon={CalendarSync}
          tone="peach"
          title={messages.plansTitle}
          detail={dashboard.plans.length === 0 ? messages.emptyPlans : messages.safety}
        />
        {dashboard.plans.length === 0 ? null : (
          <div className="ws-cards" data-wide="true">
            {dashboard.plans.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                dashboard={dashboard}
                locale={locale}
                messages={messages}
                today={today}
                horizon={horizon}
                identity={identities.plans[plan.id]}
                canOpenNew={canOpenNew}
                selectedQuery={selectedQuery}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function PlanCard({
  plan,
  dashboard,
  locale,
  messages,
  today,
  horizon,
  identity,
  canOpenNew,
  selectedQuery,
}: {
  plan: RecurringPlan;
  dashboard: RecurringDashboard;
  locale: "fr" | "ar";
  messages: ClientRecurringMessages;
  today: string;
  horizon: string;
  identity: { transition: CommandIdentity; generate: CommandIdentity };
  canOpenNew: boolean;
  selectedQuery: string;
}) {
  const template = dashboard.requests.find((request) => request.id === plan.templateRequestId),
    prefix = useId();
  const [transitionState, transitionAction, transitionPending] = useActionState(transitionPlanAction, idle),
    [generateState, generateAction, generatePending] = useActionState(generateOccurrencesAction, idle);
  const transitionIdentity = useCommandIdentity("TRANSITION_PLAN", transitionState, identity.transition),
    generateIdentity = useCommandIdentity("GENERATE_OCCURRENCES", generateState, identity.generate);
  return (
    <article>
      <div className="ws-cards__head">
        <h3>{template?.description ?? messages.template}</h3>
        <span className="client-status-chip" data-tone={plan.status === "ACTIVE" ? "mint" : plan.status === "PAUSED" ? "peach" : "slate"}>
          {messages.statuses[plan.status]}
        </span>
      </div>
      <dl className="ws-lines">
        <Stat label={messages.cadence} value={messages.cadences[plan.cadence]} />
        <Stat label={messages.schedule} value={`${displayDate(plan.startsOn, locale)} — ${plan.endsOn ? displayDate(plan.endsOn, locale) : messages.openEnded}`} />
        <Stat label={messages.updated} value={formatDateCasablanca(plan.updatedAt, locale)} />
      </dl>
      <section aria-labelledby={`${prefix}-occurrences`}>
        <h4 id={`${prefix}-occurrences`}>
          {messages.occurrences} <span dir="ltr">({plan.occurrences.length})</span>
        </h4>
        {plan.occurrences.length === 0 ? (
          <p className="client-access-note">{messages.noOccurrences}</p>
        ) : (
          <ol className="ws-lines ws-lines--list">
            {plan.occurrences.map((occurrence) => (
              <li key={occurrence.id}>
                <time dateTime={occurrence.scheduledOn}>{displayDate(occurrence.scheduledOn, locale)}</time>
                <Link className="client-text-link" href={`/${locale}/client/demandes/${occurrence.generatedRequestId}${selectedQuery}`}>
                  {messages.viewDraft}
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
      {dashboard.access.canManage && plan.canManage ? (
        <WorkspaceDisclosure id={`${prefix}-actions`} Icon={CalendarSync} title={messages.planActions}>
          {plan.status !== "ENDED" ? (
            <form action={transitionAction} onSubmitCapture={transitionIdentity.onSubmitCapture} className="ws-form">
              <IdentityFields locale={locale} identity={identity.transition} refs={transitionIdentity} />
              <input type="hidden" name="planId" value={plan.id} />
              <input type="hidden" name="expectedRowVersion" value={plan.rowVersion} />
              <WorkspaceField id={`${prefix}-transition-reason`} label={messages.transitionReason}>
                <input id={`${prefix}-transition-reason`} name="reason" required minLength={3} maxLength={500} />
              </WorkspaceField>
              <div className="ws-form__foot">
                <button type="submit" name="action" value={plan.status === "ACTIVE" ? "PAUSE" : "RESUME"} disabled={transitionPending} className="admin-soft-cta">
                  {transitionPending ? messages.transitionPending : plan.status === "ACTIVE" ? messages.pause : messages.resume}
                </button>
                <button type="submit" name="action" value="END" disabled={transitionPending} className="client-ghost-link">
                  {transitionPending ? messages.transitionPending : messages.end}
                </button>
              </div>
              <Feedback state={transitionState} messages={messages} />
            </form>
          ) : null}
          {plan.status === "ACTIVE" && canOpenNew ? (
            <form action={generateAction} onSubmitCapture={generateIdentity.onSubmitCapture} className="ws-form">
              <IdentityFields locale={locale} identity={identity.generate} refs={generateIdentity} />
              <input type="hidden" name="planId" value={plan.id} />
              <h5 className="ws-form__wide">{messages.generateTitle}</h5>
              <WorkspaceField id={`${prefix}-through`} label={messages.throughDate}>
                <input
                  id={`${prefix}-through`}
                  name="throughDate"
                  type="date"
                  min={today}
                  max={horizon}
                  required

                  dir="ltr"
                  aria-describedby={`${prefix}-bounds`}
                />
              </WorkspaceField>
              <WorkspaceField id={`${prefix}-max`} label={messages.maxOccurrences}>
                <input
                  id={`${prefix}-max`}
                  name="maxOccurrences"
                  type="number"
                  min={1}
                  max={24}
                  step={1}
                  defaultValue={12}
                  required

                  dir="ltr"
                  aria-describedby={`${prefix}-bounds`}
                />
              </WorkspaceField>
              <p id={`${prefix}-bounds`} className="client-access-note ws-form__wide">
                {messages.generationLimit}
              </p>
              <button type="submit" disabled={generatePending} className="admin-primary-cta">
                {generatePending ? messages.generatePending : messages.generate}
              </button>
              <Feedback state={generateState} messages={messages} />
            </form>
          ) : null}
        </WorkspaceDisclosure>
      ) : null}
    </article>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
