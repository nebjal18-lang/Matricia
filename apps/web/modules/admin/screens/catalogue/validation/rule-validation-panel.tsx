"use client";

import Link from "@/modules/shared/ui/intent-link";
import { BookOpen,ClipboardList,FlaskConical,ListChecks,ShieldCheck } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { usePathname,useRouter } from "next/navigation";
import { useActionState,useId,useTransition,type FormEvent } from "react";
import { Alert,AlertDescription } from "@/modules/shared/ui/alert";
import { Badge } from "@/modules/shared/ui/badge";
import type { RuleValidationWorkspace } from "@/modules/shared/lib/rule-validation/model";
import { simulateRules,validateRules,type RuleValidationActionState } from "./actions";
import type { RuleValidationMessages } from "./messages";

const initialState: RuleValidationActionState = { status: "idle" };

function localized(values: Record<string, string>, key: string, fallback: string): string {
  return values[key] ?? fallback;
}

function SimulationField({
  question,
  prefix,
  locale,
  messages,
}: {
  question: RuleValidationWorkspace["questions"][number];
  prefix: "answer:" | "previous:";
  locale: "fr" | "ar";
  messages: RuleValidationMessages;
}) {
  const id = `${prefix === "answer:" ? "current" : "previous"}-${question.id}`;
  const label = `${locale === "ar" ? question.labelAr : question.labelFr}${prefix === "previous:" ? ` — ${messages.previousValue}` : ""}`;
  return (
    <WorkspaceField id={id} label={label}>
      {question.answerType === "YES_NO" ? (
        <select id={id} name={`${prefix}${question.id}`} defaultValue="">
          <option value="">{messages.noValue}</option>
          <option value="__TRUE__">{messages.yes}</option>
          <option value="__FALSE__">{messages.no}</option>
        </select>
      ) : (
        <input id={id} name={`${prefix}${question.id}`} dir="auto" maxLength={4000} />
      )}
    </WorkspaceField>
  );
}

function Feedback({ state, messages }: { state: RuleValidationActionState; messages: RuleValidationMessages }) {
  if (state.status === "idle") return null;
  const text =
    state.status === "success"
      ? state.operation === "VALIDATION"
        ? state.report.valid
          ? messages.successValidation
          : messages.invalidRules
        : messages.successSimulation
      : ({ VALIDATION: messages.validationError, UNAUTHENTICATED: messages.unauthenticated, FORBIDDEN: messages.forbidden, FAILED: messages.failed } as const)[state.reason];
  return (
    <Alert
      variant={state.status === "error" || (state.status === "success" && state.operation === "VALIDATION" && !state.report.valid) ? "destructive" : "default"}
      role={state.status === "error" ? "alert" : "status"}
      aria-live="polite"
    >
      <AlertDescription>{text}</AlertDescription>
    </Alert>
  );
}

function ValidationEvidence({ state, messages, locale }: { state: RuleValidationActionState; messages: RuleValidationMessages; locale: "fr" | "ar" }) {
  if (state.status !== "success" || state.operation !== "VALIDATION") return null;
  const report = state.report;
  return (
    <section aria-labelledby="validation-result" className="ws-panel">
      <h3 id="validation-result" className="font-semibold">
        {messages.resultTitle}
      </h3>
      <dl className="ws-lines">
        <div>
          <dt>{messages.status}</dt>
          <dd>
            <Badge variant={report.valid ? "default" : "destructive"}>{report.valid ? messages.valid : messages.invalid}</Badge>
          </dd>
        </div>
        <div>
          <dt>{messages.questionCount}</dt>
          <dd>{new Intl.NumberFormat(locale === "ar" ? "ar-MA" : "fr-MA").format(report.question_count)}</dd>
        </div>
        <div>
          <dt>{messages.ruleCount}</dt>
          <dd>{new Intl.NumberFormat(locale === "ar" ? "ar-MA" : "fr-MA").format(report.rule_count)}</dd>
        </div>
      </dl>
      <h4 className="font-medium">{messages.errors}</h4>
      {report.errors.length === 0 ? (
        <p className="text-sm text-muted-foreground">{messages.noErrors}</p>
      ) : (
        <ul className="space-y-2">
          {report.errors.map((error) => (
            <li key={`${error.rule_version_id}-${error.code}`} className="rounded-md border border-destructive/40 p-3 text-sm">
              <span className="font-medium">{localized(messages.validationCodes, error.code, messages.failed)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SimulationEvidence({ state, messages, locale }: { state: RuleValidationActionState; messages: RuleValidationMessages; locale: "fr" | "ar" }) {
  if (state.status !== "success" || state.operation !== "SIMULATION") return null;
  const simulation = state.simulation;
  return (
    <section aria-labelledby="simulation-result" className="ws-panel">
      <h3 id="simulation-result" className="font-semibold">
        {messages.resultTitle}
      </h3>
      <dl className="ws-lines">
        <div>
          <dt>{messages.score}</dt>
          <dd>
            <bdi>{new Intl.NumberFormat(locale === "ar" ? "ar-MA" : "fr-MA").format(simulation.score_basis_points)}</bdi> {messages.basisPoints}
          </dd>
        </div>
      </dl>
      <h4 className="font-medium">{messages.actionsTriggered}</h4>
      {simulation.triggered_actions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{messages.noActions}</p>
      ) : (
        <ol className="space-y-2">
          {simulation.triggered_actions.map((action, index) => (
            <li key={`${action.rule_version_id}-${action.evaluation_order}-${index}`} className="rounded-md border p-3 text-sm">
              <span className="font-medium">{localized(messages.actions, action.type, messages.unknown)}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{locale === "ar" ? `الترتيب ${action.evaluation_order}` : `Ordre ${action.evaluation_order}`}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function RuleValidationPanel({ workspace, locale, messages }: { workspace: RuleValidationWorkspace; locale: "fr" | "ar"; messages: RuleValidationMessages }) {
  const prefix = useId();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [validationState, validationAction, validationPending] = useActionState(validateRules, initialState);
  const [simulationState, simulationAction, simulationPending] = useActionState(simulateRules, initialState);
  const selected = workspace.versions.find((version) => version.id === workspace.selectedVersionId) ?? null;

  function openVersion(versionId: string) {
    const params = new URLSearchParams();
    params.set("questionnaire", versionId);
    const href = `${pathname}?${params.toString()}#regles`;
    startTransition(() => {
      router.replace(href);
    });
    window.setTimeout(() => {
      const target = document.getElementById("regles");
      if (!(target instanceof HTMLElement)) return;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      const focusable = target.querySelector<HTMLElement>("button,input,select,textarea,a");
      focusable?.focus({ preventScroll: true });
    }, 350);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const versionId = String(data.get("questionnaire") ?? "");
    if (!versionId) return;
    openVersion(versionId);
  }

  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  if (workspace.versions.length === 0)
    return (
      <WorkspaceEmpty Icon={ClipboardList} title={t("Aucun questionnaire à tester", "لا يوجد استبيان للاختبار")} detail={t("Créez d’abord un questionnaire dans le catalogue.", "أنشئوا أولاً استبياناً في الدليل.")}>
        <Link className="admin-primary-cta" href={`/${locale}/administration/catalogue`}>
          {t("Ouvrir le catalogue", "فتح الدليل")}
        </Link>
      </WorkspaceEmpty>
    );

  return (
    <div className="client-stack">
      <section className="client-card" aria-labelledby={`${prefix}-choice`}>
        <WorkspaceHeading id={`${prefix}-choice`} Icon={ClipboardList} title={messages.selector} detail={selected ? `${localized(messages.audiences, selected.audience, messages.unknown)} · ${localized(messages.statuses, selected.status, messages.unknown)}` : messages.chooseVersion} />
        <form onSubmit={onSubmit} className="ws-form">
          <WorkspaceField id={`${prefix}-version`} wide label={messages.chooseVersion}>
            <select
              id={`${prefix}-version`}
              name="questionnaire"
              defaultValue={workspace.selectedVersionId ?? ""}
              dir={locale === "ar" ? "rtl" : "ltr"}
              required
              onChange={(event) => {
                if (event.currentTarget.form) openVersion(event.currentTarget.value);
              }}
            >
              {workspace.versions.map((version) => (
                <option key={version.id} value={version.id}>
                  {locale === "ar" ? version.titleAr : version.titleFr} · {messages.version} {version.version}
                </option>
              ))}
            </select>
          </WorkspaceField>
          <div className="ws-form__foot">
            <button type="submit" className="admin-soft-cta" disabled={pending}>
              {pending ? t("Ouverture…", "جارٍ الفتح…") : t("Ouvrir", "فتح")}
            </button>
          </div>
        </form>
      </section>
      {selected ? (
        <>
          <section id="simulation" className="client-card scroll-mt-24" aria-labelledby={`${prefix}-simulation`}>
            <WorkspaceHeading id={`${prefix}-simulation`} Icon={FlaskConical} tone="mint" title={messages.simulationTitle} detail={messages.simulationDescription} />
            {workspace.questions.length === 0 ? (
              <p>{messages.emptyQuestions}</p>
            ) : (
              <form action={simulationAction} className="ws-form">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="questionnaireVersionId" value={selected.id} />
                {workspace.questions.map((question) => (
                  <SimulationField key={`answer:${question.id}`} question={question} prefix="answer:" locale={locale} messages={messages} />
                ))}
                <details className="ws-more ws-form__wide">
                  <summary>{messages.previousAnswers}</summary>
                  <div className="ws-form">
                    {workspace.questions.map((question) => (
                      <SimulationField key={`previous:${question.id}`} question={question} prefix="previous:" locale={locale} messages={messages} />
                    ))}
                  </div>
                </details>
                <div className="ws-form__foot">
                  <button type="submit" className="admin-primary-cta" disabled={simulationPending}>
                    {simulationPending ? messages.processing : messages.simulate}
                  </button>
                  <p>{messages.jsonHelp}</p>
                </div>
              </form>
            )}
            <div aria-live="polite" className="client-stack">
              <Feedback state={simulationState} messages={messages} />
              <SimulationEvidence state={simulationState} messages={messages} locale={locale} />
            </div>
          </section>
          <section id="regles" className="client-card scroll-mt-24" aria-labelledby={`${prefix}-check`}>
            <WorkspaceHeading id={`${prefix}-check`} Icon={ShieldCheck} title={messages.validationTitle} detail={messages.validationDescription}>
              <form action={validationAction}>
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="questionnaireVersionId" value={selected.id} />
                <button type="submit" className="admin-soft-cta" disabled={validationPending}>
                  {validationPending ? messages.processing : messages.validate}
                </button>
              </form>
            </WorkspaceHeading>
            <div aria-live="polite" className="client-stack">
              <Feedback state={validationState} messages={messages} />
              <ValidationEvidence state={validationState} messages={messages} locale={locale} />
            </div>
          </section>
          {workspace.questions.length ? (
            <WorkspaceDisclosure id="revue" Icon={ListChecks} tone="peach" title={messages.questionsTitle} detail={t(`${workspace.questions.length} question(s).`, `عدد الأسئلة: ${workspace.questions.length}.`)}>
              <ol className="ws-cards">
                {workspace.questions.map((question) => (
                  <li key={question.id}>
                    <div className="ws-cards__head">
                      <h3>{locale === "ar" ? question.labelAr : question.labelFr}</h3>
                      <span className="client-status-chip" data-tone={question.required ? "coral" : "sky"}>
                        {question.required ? messages.required : messages.optional}
                      </span>
                    </div>
                    <p>{localized(messages.answerTypes, question.answerType, messages.unknown)}</p>
                  </li>
                ))}
              </ol>
            </WorkspaceDisclosure>
          ) : null}
        </>
      ) : null}
      <WorkspaceDisclosure Icon={BookOpen} title={messages.referenceTitle} detail={messages.referenceDescription}>
        <div className="grid gap-5 md:grid-cols-2">
          <section>
            <h3 className="font-semibold">{messages.operatorsTitle}</h3>
            <ul className="ws-steps">
              {Object.entries(messages.operators).map(([code, label]) => (
                <li key={code}>
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3 className="font-semibold">{messages.actionsTitle}</h3>
            <ul className="ws-steps">
              {Object.entries(messages.actions).map(([code, label]) => (
                <li key={code}>
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </WorkspaceDisclosure>
    </div>
  );
}
