"use client";
import { accord } from "@/modules/shared/lib/format/accord";
import Link from "@/modules/shared/ui/intent-link";
import { ClipboardList,History,Send } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { formatMoneyInput } from "@/modules/shared/lib/money-input";
import { createContext,useContext,useActionState,useEffect,useId,useRef,useState,useSyncExternalStore,type FormEvent } from "react";
import { Badge } from "@/modules/shared/ui/badge";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Label } from "@/modules/shared/ui/label";
import { Textarea } from "@/modules/shared/ui/textarea";
import type { CommandIdentity } from "@/modules/shared/lib/questionnaire-sessions/contracts";
import { parseQuestionValidation,type DocumentOption,type Question,type QuestionnaireDashboard,type SessionDetail } from "@/modules/shared/lib/questionnaire-sessions/model";
import { saveQuestionnaireAnswerAction,startQuestionnaireAction,submitQuestionnaireAction,type QuestionnaireActionState } from "./actions";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { failureMessage,type QuestionnaireMessages } from "./messages";
import { StructuredQuestionControl } from "./structured-controls";

const idle: QuestionnaireActionState = { status: "idle" };
type SiteOption = { id: string; nameFr: string; nameAr: string };
type QuestionnaireRuntime = {
  basePath: string;
  canEdit: boolean;
  actions: { start: typeof startQuestionnaireAction; save: typeof saveQuestionnaireAnswerAction; submit: typeof submitQuestionnaireAction };
};
const QuestionnaireRuntimeContext = createContext<QuestionnaireRuntime>({
  basePath: "",
  canEdit: true,
  actions: { start: startQuestionnaireAction, save: saveQuestionnaireAnswerAction, submit: submitQuestionnaireAction },
});
type Props = {
  runtime?: Partial<QuestionnaireRuntime>;
  locale: "fr" | "ar";
  dashboard: QuestionnaireDashboard;
  messages: QuestionnaireMessages;
  identities: { start: CommandIdentity; submit: CommandIdentity; answers: Record<string, CommandIdentity> };
  sites?: SiteOption[];
};
const localized = (locale: "fr" | "ar", fr: string, ar: string) => (locale === "ar" ? ar : fr);
function displayDate(value: string, locale: "fr" | "ar") {
  return formatDateTimeCasablanca(value, locale);
}

function IdentityFields({ locale, identity }: { locale: "fr" | "ar"; identity: CommandIdentity }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={identity.idempotencyKey} />
      <input type="hidden" name="correlationId" value={identity.correlationId} />
    </>
  );
}
function Feedback({ state, messages, success, id }: { state: QuestionnaireActionState; messages: QuestionnaireMessages; success: string; id?: string }) {
  if (state.status === "idle") return null;
  return state.status === "success" ? (
    <p id={id} role="status" className="text-sm font-medium text-primary">
      {success}
    </p>
  ) : (
    <p id={id} role="alert" className="text-sm font-medium text-destructive">
      {failureMessage(messages, state.reason)}
    </p>
  );
}

export function QuestionnairePanel({ locale, dashboard, messages, identities, sites = [], runtime }: Props) {
  return (
    <QuestionnaireRuntimeContext.Provider
      value={{
        basePath: `/${locale}/client/questionnaires`,
        canEdit: true,
        actions: { start: startQuestionnaireAction, save: saveQuestionnaireAnswerAction, submit: submitQuestionnaireAction },
        ...runtime,
      }}
    >
      <div className="client-stack">
        {dashboard.selected ? (
          <SessionEditor locale={locale} session={dashboard.selected} documents={dashboard.documents} messages={messages} identities={identities} />
        ) : null}
        <SessionsPanel locale={locale} dashboard={dashboard} messages={messages} />
        <StartPanel locale={locale} dashboard={dashboard} messages={messages} identity={identities.start} sites={sites} />
      </div>
    </QuestionnaireRuntimeContext.Provider>
  );
}

function StartPanel({
  locale,
  dashboard,
  messages,
  identity,
  sites,
}: {
  locale: "fr" | "ar";
  dashboard: QuestionnaireDashboard;
  messages: QuestionnaireMessages;
  identity: CommandIdentity;
  sites: SiteOption[];
}) {
  const [state, action, pending] = useActionState(useContext(QuestionnaireRuntimeContext).actions.start, idle),
    formId = useId();
  const { basePath, canEdit } = useContext(QuestionnaireRuntimeContext);
  if (!canEdit) return <p role="status">{locale === "ar" ? "استبيانات التأهيل للقراءة فقط حسب صلاحياتكم." : "Vos droits permettent de consulter les questionnaires de qualification."}</p>;
  if (!dashboard.questionnaires.length)
    return (
      <section aria-labelledby={`${formId}-title`} className="client-card">
        <WorkspaceHeading id={`${formId}-title`} Icon={ClipboardList} title={messages.startTitle} detail={messages.availableEmpty} />
      </section>
    );
  return (
    <section aria-labelledby={`${formId}-title`} className="client-card">
      <WorkspaceHeading id={`${formId}-title`} Icon={ClipboardList} title={messages.startTitle} detail={locale === "ar" ? "اختاروا الاستبيان، ثم أجيبوا على راحتكم: تُحفظ الإجابات تلقائيا." : "Choisissez-le, puis répondez à votre rythme : vos réponses s’enregistrent toutes seules."} />
      <form action={action} className="ws-form">
        <IdentityFields locale={locale} identity={identity} />
        {dashboard.organizations.length === 1 ? (
          <input type="hidden" name="organizationId" value={dashboard.organizations[0]!.id} />
        ) : (
          <div className="ws-field">
            <label htmlFor={`${formId}-org`}>{messages.organization}</label>
            <select id={`${formId}-org`} name="organizationId" required>
            {dashboard.organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </select>
          </div>
        )}
        <div className="ws-field">
          <label htmlFor={`${formId}-questionnaire`}>{messages.questionnaire}</label>
          <select id={`${formId}-questionnaire`} name="questionnaireVersionId" required>
            {dashboard.questionnaires.map((questionnaire) => (
              <option key={questionnaire.id} value={questionnaire.id}>
                {localized(locale, questionnaire.titleFr, questionnaire.titleAr)}
              </option>
            ))}
          </select>
        </div>
        <div className="ws-field">
          <label htmlFor={`${formId}-site`}>
            {messages.companySite} <span className="text-muted-foreground">({messages.optional})</span>
          </label>
          {sites.length === 0 ? (
            <p id={`${formId}-site`}>
              {messages.noCompanySite}
            </p>
          ) : (
            <select id={`${formId}-site`} name="siteId">
              <option value="">{messages.optional}</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {localized(locale, site.nameFr, site.nameAr)}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="ws-field">
          <label htmlFor={`${formId}-due`}>
            {messages.dueAt} <span className="text-muted-foreground">({messages.optional})</span>
          </label>
          <Input id={`${formId}-due`} name="dueAt" type="date" className="min-h-11" dir="ltr" />
        </div>
        <div className="ws-form__foot">
          <Button disabled={pending} className="min-h-11">
            {pending ? messages.starting : messages.start}
          </Button>
          <Feedback state={state} messages={messages} success={messages.startSuccess} />
          {state.status === "success" ? (
            <Link
              href={`${basePath}?session=${state.sessionId}${dashboard.organizations.length === 1 ? `&organizationId=${dashboard.organizations[0]!.id}` : ""}`}
              className="inline-flex min-h-11 items-center font-medium text-primary underline"
            >
              {messages.openSession}
            </Link>
          ) : null}
        </div>
      </form>
    </section>
  );
}

function SessionsPanel({ locale, dashboard, messages }: { locale: "fr" | "ar"; dashboard: QuestionnaireDashboard; messages: QuestionnaireMessages }) {
  const title = useId();
  const { basePath } = useContext(QuestionnaireRuntimeContext);
  return (
    <section aria-labelledby={title} className="client-card">
      <WorkspaceHeading id={title} Icon={History} tone="peach" title={messages.sessionsTitle} {...(dashboard.sessions.length ? {} : { detail: messages.sessionsEmpty })} />
      <ul className="ws-lines--list">
        {dashboard.sessions.map((session) => (
          <li key={session.id}>
            <span>
              <strong>{localized(locale, session.titleFr, session.titleAr)}</strong>
              <small>
                {messages.updated} <time dateTime={session.updatedAt}>{displayDate(session.updatedAt, locale)}</time>
              </small>
            </span>
            <span className="ws-actions">
            <span className="client-status-chip" data-tone={session.status === "SUBMITTED" ? "mint" : "sky"}>{messages.statuses[session.status]}</span>
            <Link href={`${basePath}?session=${session.id}&organizationId=${session.organizationId}`} aria-current={dashboard.selected?.id === session.id ? "page" : undefined} className="client-ghost-link">
              {session.status === "SUBMITTED" ? messages.view : messages.resume}
            </Link>
          </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SessionEditor({
  locale,
  session,
  documents,
  messages,
  identities,
}: {
  locale: "fr" | "ar";
  session: SessionDetail;
  documents?: DocumentOption[];
  messages: QuestionnaireMessages;
  identities: Props["identities"];
}) {
  const editable = useContext(QuestionnaireRuntimeContext).canEdit && ["DRAFT", "IN_PROGRESS", "READY"].includes(session.status),
    percentage = session.questionCount ? Math.round((session.answeredCount * 100) / session.questionCount) : 0;
  return (
    <section aria-labelledby="questionnaire-current-title" className="client-stack">
      <header className="client-card">
        <WorkspaceHeading id="questionnaire-current-title" Icon={ClipboardList} title={localized(locale, session.titleFr, session.titleAr)} detail={localized(locale, session.descriptionFr, session.descriptionAr)}>
          <span className="client-status-chip" data-tone={session.status === "SUBMITTED" ? "mint" : "sky"}>{messages.statuses[session.status]}</span>
        </WorkspaceHeading>
        <div>
          <p>
            {messages.progress} : <strong><bdi dir="ltr">{session.answeredCount}/{session.questionCount} · {percentage}%</bdi></strong>
          </p>
          <progress
            aria-label={messages.progressName.replace("{percentage}", String(percentage))}
            className="mt-2 h-3 w-full accent-primary"
            max={session.questionCount || 1}
            value={session.answeredCount}
          >
            {percentage}%
          </progress>
        </div>
        {editable ? (
          <p className="client-access-note">{messages.autoSave}</p>
        ) : (
          <p className="client-access-note">
            {["DRAFT", "IN_PROGRESS", "READY"].includes(session.status)
              ? locale === "ar"
                ? "للقراءة فقط"
                : "Consultation en lecture seule"
              : messages.terminalStates[session.status === "SUBMITTED" ? "SUBMITTED" : session.status === "ABANDONED" ? "ABANDONED" : "EXPIRED"]}
          </p>
        )}
      </header>
      {session.sections.map((section) => (
        <article key={section.id} aria-labelledby={`section-${section.id}`} className="client-card">
          <h3 id={`section-${section.id}`}>
            {localized(locale, section.labelFr, section.labelAr)}
          </h3>
          {localized(locale, section.helpFr ?? "", section.helpAr ?? "") ? (
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{localized(locale, section.helpFr ?? "", section.helpAr ?? "")}</p>
          ) : null}
          <div className="client-stack">
            {section.questions.map((question, index) =>
              editable ? (
                <QuestionForm
                  key={question.id}
                  locale={locale}
                  session={session}
                  question={question}
                  documents={documents}
                  messages={messages}
                  identity={identities.answers[question.id]}
                  position={index + 1}
                />
              ) : (
                <ReadonlyAnswer key={question.id} locale={locale} question={question} messages={messages} position={index + 1} />
              ),
            )}
          </div>
        </article>
      ))}
      {editable ? <SubmitPanel locale={locale} session={session} messages={messages} identity={identities.submit} /> : null}
    </section>
  );
}

// The server snapshot is deterministic even with Node24's partial navigator.
// React reconciles the real browser connectivity only after hydration.
function subscribeConnectivity(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}
const browserConnectivity = () => navigator.onLine !== false;
const serverConnectivity = () => true;

function QuestionForm({
  locale,
  session,
  question,
  documents,
  messages,
  identity,
  position,
}: {
  locale: "fr" | "ar";
  session: SessionDetail;
  question: Question;
  documents?: DocumentOption[];
  messages: QuestionnaireMessages;
  identity: CommandIdentity;
  position: number;
}) {
  const [state, action, pending] = useActionState(useContext(QuestionnaireRuntimeContext).actions.save, idle),
    prefix = useId(),
    formRef = useRef<HTMLFormElement>(null),
    timerRef = useRef<ReturnType<typeof setTimeout> | null>(null),
    pendingRef = useRef(pending),
    queuedRef = useRef(false),
    [networkState, setNetworkState] = useState<"online" | "offline" | "queued">("online");
  const connected = useSyncExternalStore(subscribeConnectivity, browserConnectivity, serverConnectivity);
  const visibleNetworkState = networkState === "online" && !connected ? "offline" : networkState;
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);
  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );
  useEffect(() => {
    const offline = () => setNetworkState(queuedRef.current ? "queued" : "offline");
    const online = () => {
      setNetworkState("online");
      if (queuedRef.current && !pendingRef.current) {
        queuedRef.current = false;
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, []);
  useEffect(() => {
    if (state.status !== "success" || state.operation !== "SAVED") return;
    const form = formRef.current;
    const sessionVersion = form?.elements.namedItem("expectedSessionRowVersion") as HTMLInputElement | null;
    const answerVersion = form?.elements.namedItem("expectedAnswerRowVersion") as HTMLInputElement | null;
    if (sessionVersion && state.serverRowVersion) sessionVersion.value = String(state.serverRowVersion);
    if (answerVersion && state.answerRowVersion) answerVersion.value = String(state.answerRowVersion);
    queuedRef.current = false;
  }, [state]);
  const helpId = localized(locale, question.helpFr ?? "", question.helpAr ?? "") ? `${prefix}-help` : undefined,
    errorId = state.status === "error" ? `${prefix}-error` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;
  function scheduleAutosave() {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (!navigator.onLine) {
      queuedRef.current = true;
      setNetworkState("queued");
      return;
    }
    timerRef.current = setTimeout(() => {
      if (!pendingRef.current) formRef.current?.requestSubmit();
    }, 800);
  }
  function onSubmitCapture(event: FormEvent<HTMLFormElement>) {
    if (!navigator.onLine) {
      event.preventDefault();
      queuedRef.current = true;
      setNetworkState("queued");
      return;
    }
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      const form = formRef.current;
      if (form) {
        const idempotency = form.elements.namedItem("idempotencyKey") as HTMLInputElement | null,
          correlation = form.elements.namedItem("correlationId") as HTMLInputElement | null;
        if (idempotency) idempotency.value = crypto.randomUUID();
        if (correlation) correlation.value = crypto.randomUUID();
      }
    }
  }
  return (
    <form ref={formRef} action={action} onChange={scheduleAutosave} onSubmitCapture={onSubmitCapture} className="rounded-xl border p-4 sm:p-5">
      <IdentityFields locale={locale} identity={identity} />
      <input type="hidden" name="sessionId" value={session.id} />
      <input type="hidden" name="questionVersionId" value={question.id} />
      <input type="hidden" name="expectedSessionRowVersion" value={session.rowVersion} />
      <input type="hidden" name="expectedAnswerRowVersion" value={question.answer?.rowVersion ?? 0} />
      <input type="hidden" name="answerType" value={question.type} />
      <input type="hidden" name="nullable" value={String(question.nullable)} />
      <input type="hidden" name="required" value={String(question.required)} />
      <fieldset disabled={pending}>
        <legend className="w-full">
          <span className="text-sm text-muted-foreground" dir="ltr">
            {position}. {messages.types[question.type]}
          </span>
          <span className="mt-1 block text-base font-semibold">
            {localized(locale, question.labelFr, question.labelAr)} {question.required ? <span className="ms-2 text-sm text-destructive">({messages.required})</span> : null}
          </span>
        </legend>
        {question.answer?.requiresRevalidation ? (
          <p role="status" className="mt-3 rounded-lg border border-amber-500/40 bg-amber-50 p-3 text-sm font-medium text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">
            {question.answer?.prefilled ? messages.prefilledAnswer : messages.expiredAnswer}
          </p>
        ) : null}
        {helpId ? (
          <p id={helpId} className="mt-2 text-sm leading-6 text-muted-foreground">
            {localized(locale, question.helpFr ?? "", question.helpAr ?? "")}
          </p>
        ) : null}
        {localized(locale, question.whyFr ?? "", question.whyAr ?? "") ? (
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer font-medium text-primary">{messages.why}</summary>
            <p className="mt-2 text-muted-foreground">{localized(locale, question.whyFr ?? "", question.whyAr ?? "")}</p>
          </details>
        ) : null}
        <div className="mt-4">
          <QuestionControl question={question} documents={documents} messages={messages} prefix={prefix} describedBy={describedBy} locale={locale} />
        </div>
        {question.nullable ? (
          <label className="mt-4 flex min-h-11 items-center gap-3">
            <input type="checkbox" name="clear" value="true" className="size-5 accent-primary" />
            {messages.clear}
          </label>
        ) : null}
      </fieldset>
      {visibleNetworkState !== "online" ? (
        <p role="status" className="mt-3 rounded-lg border border-amber-500/40 bg-amber-50 p-3 text-sm font-medium text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">
          {visibleNetworkState === "queued" ? messages.saveQueued : messages.offline}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button disabled={pending} className="min-h-11">
          {pending ? messages.saving : question.answer?.requiresRevalidation ? (question.answer.prefilled ? messages.confirmPrefill : messages.revalidate) : messages.save}
        </Button>
        <Badge variant={question.answer && !question.answer.requiresRevalidation ? "secondary" : "outline"}>
          {question.answer?.requiresRevalidation ? (question.answer.prefilled ? messages.prefilledAnswer : messages.expiredAnswer) : question.answer ? messages.saved : messages.notSaved}
        </Badge>
        {visibleNetworkState === "queued" ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => {
              if (navigator.onLine) {
                queuedRef.current = false;
                formRef.current?.requestSubmit();
              }
            }}
          >
            {messages.retryNetwork}
          </Button>
        ) : null}
      </div>
      <div className="mt-3">
        <Feedback id={errorId} state={state} messages={messages} success={messages.saved} />
        {state.status === "error" && state.reason === "CONFLICT" ? (
          <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => window.location.reload()}>
            {messages.refreshConflict}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

type QuestionControlProps = { question: Question; documents?: DocumentOption[]; messages: QuestionnaireMessages; prefix: string; describedBy?: string; locale: "fr" | "ar" };
function QuestionControl(props: QuestionControlProps) {
  return (
    <div aria-describedby={props.describedBy}>
      <QuestionControlContent {...props} />
    </div>
  );
}
function QuestionControlContent({ question, documents = [], messages, prefix, describedBy, locale }: QuestionControlProps) {
  const value = question.answer?.value;
  if (["FILE", "IMAGE", "MULTI_FILE", "TABLE", "REPEATER", "CONTACT", "ORGANIZATION", "PRODUCT_LIST", "SITE_LIST", "MILESTONE_LIST", "BUDGET_BREAKDOWN"].includes(question.type))
    return <StructuredQuestionControl question={question} documents={documents} messages={messages} describedBy={describedBy} />;
  if (question.type === "YES_NO")
    return (
      <div className="flex flex-wrap gap-5" aria-describedby={describedBy}>
        {[
          ["true", messages.yes],
          ["false", messages.no],
        ].map(([raw, label]) => (
          <label key={raw} className="flex min-h-11 items-center gap-2">
            <input type="radio" name="answerValue" value={raw} defaultChecked={value === (raw === "true")} required={question.required} className="size-5 accent-primary" />
            {label}
          </label>
        ))}
      </div>
    );
  if (question.type === "SINGLE_CHOICE")
    return (
      <div className="grid gap-2" aria-describedby={describedBy}>
        {question.options.map((option) => (
          <label key={option.value} className="flex min-h-11 items-center gap-3 rounded-lg border px-3" dir="auto">
            <input type="radio" name="answerValue" value={option.value} defaultChecked={value === option.value} required={question.required} className="size-5 accent-primary" />
            {localized(locale, option.labelFr, option.labelAr)}
          </label>
        ))}
      </div>
    );
  if (question.type === "MULTIPLE_CHOICE") {
    const values = Array.isArray(value) ? value.map(String) : [];
    return (
      <div className="grid gap-2">
        {question.options.map((option) => (
          <label key={option.value} className="flex min-h-11 items-center gap-3 rounded-lg border px-3" dir="auto">
            <input type="checkbox" name="answerValue" value={option.value} defaultChecked={values.includes(option.value)} className="size-5 accent-primary" />
            {localized(locale, option.labelFr, option.labelAr)}
          </label>
        ))}
      </div>
    );
  }
  if (question.type === "MONEY") {
    const money = asObject(value);
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-amount`}>{messages.amountMinor}</Label>
          <Input
            id={`${prefix}-amount`}
            name="amountMajor"
            inputMode="decimal"
            defaultValue={formatMoneyInput(asText(money?.amountMinor), asText(money?.currency) || "MAD")}
            required={question.required}
            dir="ltr"
            aria-describedby={`${prefix}-money-help`}
          />
          <p id={`${prefix}-money-help`} className="text-sm text-muted-foreground">
            {messages.amountHelp}
          </p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-currency`}>{messages.currency}</Label>
          <Input id={`${prefix}-currency`} name="currency" minLength={3} maxLength={3} pattern="[A-Z]{3}" defaultValue={asText(money?.currency) || "MAD"} required={question.required} dir="ltr" />
        </div>
      </div>
    );
  }
  if (question.type === "DATE_RANGE") {
    const range = asObject(value);
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-start`}>{messages.startDate}</Label>
          <Input id={`${prefix}-start`} name="rangeStart" type="date" defaultValue={asText(range?.start)} required={question.required} dir="ltr" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-end`}>{messages.endDate}</Label>
          <Input id={`${prefix}-end`} name="rangeEnd" type="date" defaultValue={asText(range?.end)} required={question.required} dir="ltr" />
        </div>
      </div>
    );
  }
  if (question.type === "TIME") {
    const time = asObject(value);
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <LabeledInput id={`${prefix}-local-date`} name="localDate" label={messages.localDate} type="date" value={asText(time?.localDate)} required={question.required} />
        <LabeledInput id={`${prefix}-local-time`} name="localTime" label={messages.localTime} type="time" value={asText(time?.localTime)} required={question.required} />
        <LabeledInput id={`${prefix}-zone`} name="timeZone" label={messages.timeZone} value={asText(time?.timeZone) || "Africa/Casablanca"} required={question.required} />
        <div className="grid gap-2">
          <Label htmlFor={`${prefix}-dst`}>{messages.dstPolicy}</Label>
          <select id={`${prefix}-dst`} name="dstPolicy" defaultValue={asText(time?.dstPolicy) || "REJECT"} className="min-h-11 rounded-md border bg-background px-3">
            <option value="EARLIER">{messages.earlier}</option>
            <option value="LATER">{messages.later}</option>
            <option value="REJECT">{messages.reject}</option>
          </select>
        </div>
      </div>
    );
  }
  const exact = asObject(value)?.value,
    long = question.type === "LONG_TEXT" || question.type === "ADDRESS" || question.type === "GEO_AREA";
  if (long) {
    const validation = parseQuestionValidation(question.validation);
    return (
      <div className="grid gap-2">
        <Label htmlFor={`${prefix}-value`}>{messages.types[question.type]}</Label>
        <Textarea
          id={`${prefix}-value`}
          name="answerValue"
          defaultValue={asText(value)}
          required={question.required}
          rows={5}
          aria-describedby={describedBy}
          minLength={validation.minLength}
          maxLength={validation.maxLength}
        />
      </div>
    );
  }
  const htmlType = question.type === "DATE" ? "date" : question.type === "EMAIL" ? "email" : question.type === "URL" ? "url" : question.type === "PHONE" ? "tel" : "text";
  const inputMode = ["INTEGER", "RATING_5", "RATING_10"].includes(question.type) ? "numeric" : ["DECIMAL", "PERCENTAGE", "QUANTITY", "UNIT_VALUE"].includes(question.type) ? "decimal" : undefined;
  const validation = parseQuestionValidation(question.validation);
  return (
    <div className="grid gap-2">
      <Label htmlFor={`${prefix}-value`}>{messages.types[question.type]}</Label>
      <Input
        id={`${prefix}-value`}
        name="answerValue"
        type={htmlType}
        inputMode={inputMode}
        defaultValue={exact !== undefined ? asText(exact) : asText(value)}
        required={question.required}
        aria-describedby={describedBy}
        dir={inputMode || htmlType === "date" || question.type === "CURRENCY" ? "ltr" : undefined}
        minLength={validation.minLength}
        maxLength={validation.maxLength}
        pattern={validation.pattern}
        min={validation.minimum ?? (question.type === "RATING_5" || question.type === "RATING_10" ? 1 : undefined)}
        max={validation.maximum ?? (question.type === "RATING_5" ? 5 : question.type === "RATING_10" ? 10 : question.type === "PERCENTAGE" ? 100 : undefined)}
      />
    </div>
  );
}

function LabeledInput({ id, name, label, type = "text", value, required }: { id: string; name: string; label: string; type?: string; value: string; required: boolean }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={name} type={type} defaultValue={value} required={required} dir="ltr" />
    </div>
  );
}
function asObject(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}
function asText(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function ReadonlyAnswer({ locale, question, messages, position }: { locale: "fr" | "ar"; question: Question; messages: QuestionnaireMessages; position: number }) {
  return (
    <div className="rounded-xl border p-4">
      <p className="text-sm text-muted-foreground" dir="ltr">
        {position}. {messages.types[question.type]}
      </p>
      <h4 className="mt-1 font-semibold">{localized(locale, question.labelFr, question.labelAr)}</h4>
      <div className="mt-3 rounded-lg bg-muted/50 p-3 text-sm" dir="auto">
        {question.answer ? <AnswerValue value={question.answer.value} messages={messages} choices={question.options} locale={locale} /> : messages.notSaved}
      </div>
    </div>
  );
}
function AnswerValue({ value, messages, choices = [], locale = "fr" }: { value: unknown; messages: QuestionnaireMessages; choices?: Question["options"]; locale?: "fr" | "ar" }) {
  if (value === true || value === false) return <span>{value ? messages.yes : messages.no}</span>;
  if (typeof value === "string" || typeof value === "number") {
    const match = choices.find((option) => option.value === String(value));
    return <span className="break-words">{match ? localized(locale, match.labelFr, match.labelAr) : String(value)}</span>;
  }
  if (Array.isArray(value))
    return value.length ? (
      <ol className="list-decimal space-y-2 ps-5">
        {value.map((item, index) => (
          <li key={index}>
            <AnswerValue value={item} messages={messages} choices={choices} locale={locale} />
          </li>
        ))}
      </ol>
    ) : (
      <span>{messages.emptyValue}</span>
    );
  if (value && typeof value === "object")
    return (
      <dl className="grid gap-2">
        {Object.entries(value).map(([key, item]) => (
          <div key={key} className="grid gap-1 sm:grid-cols-[minmax(8rem,1fr)_2fr]">
            <dt className="font-medium">{key}</dt>
            <dd>
              <AnswerValue value={item} messages={messages} />
            </dd>
          </div>
        ))}
      </dl>
    );
  return <span>{messages.emptyValue}</span>;
}

function SubmitPanel({ locale, session, messages, identity }: { locale: "fr" | "ar"; session: SessionDetail; messages: QuestionnaireMessages; identity: CommandIdentity }) {
  const [state, action, pending] = useActionState(useContext(QuestionnaireRuntimeContext).actions.submit, idle);
  return (
    <section aria-labelledby="submit-questionnaire" className="client-card">
      <WorkspaceHeading id="submit-questionnaire" Icon={Send} tone="mint" title={messages.submitTitle} detail={messages.submitHelp} />
      {session.expiredAnswerCount > 0 ? (
        <p role="alert" className="mt-3 rounded-lg border border-amber-500/40 bg-amber-50 p-3 text-sm font-medium text-amber-950 dark:bg-amber-950/20 dark:text-amber-100">
          {accord(messages.revalidationSummary.replace("{count}", String(session.expiredAnswerCount)))}
        </p>
      ) : null}
      <form action={action} className="mt-4 space-y-3">
        <IdentityFields locale={locale} identity={identity} />
        <input type="hidden" name="sessionId" value={session.id} />
        <input type="hidden" name="expectedSessionRowVersion" value={session.rowVersion} />
        <Button disabled={pending || session.answeredCount === 0 || session.expiredAnswerCount > 0} className="min-h-11 w-full sm:w-auto">
          {pending ? messages.submitting : messages.submit}
        </Button>
        <Feedback state={state} messages={messages} success={messages.submitSuccess} />
      </form>
    </section>
  );
}
