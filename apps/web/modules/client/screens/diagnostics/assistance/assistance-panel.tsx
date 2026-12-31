"use client";
import { accord } from "@/modules/shared/lib/format/accord";
import { GitCompareArrows,History,Lightbulb,Sparkles } from "lucide-react";
import { useActionState,useState,type ReactNode } from "react";
import type { AssistanceCandidate,AssistanceDashboard,AssistanceSuggestion } from "@/modules/shared/lib/assisted-intelligence/contracts";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { readableValue } from "@/modules/shared/lib/format/readable";
import { Button } from "@/modules/shared/ui/button";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { idleAssistanceAction,type AssistanceActionState } from "./action-state";
import { compareAnomalies,decideSuggestion,runAnalysis } from "./actions";
import type { AssistanceMessages } from "./messages";

type Keys = { analysis: string; similarity: string; decisions: Record<string, string> };
type Props = { dashboard: AssistanceDashboard; locale: "fr" | "ar"; messages: AssistanceMessages; keys: Keys };

function Feedback({ state, messages }: { state: AssistanceActionState; messages: AssistanceMessages }) {
  if (state.status === "idle") return null;
  if (state.status === "success")
    return (
      <p role="status" aria-live="polite" className="ws-form__status">
        {typeof state.suggestionCount === "number" ? accord(messages.runSuccess.replace("{count}", String(state.suggestionCount))) : messages.decided}
      </p>
    );
  return (
    <p role="alert" className="ws-form__status">
      {state.reason === "VALIDATION"
        ? messages.validation
        : state.reason === "FORBIDDEN" || state.reason === "UNAUTHENTICATED"
          ? messages.forbiddenAction
          : state.reason === "CONFLICT"
            ? messages.conflict
            : messages.failed}
    </p>
  );
}

function OrganizationField({ id, dashboard, messages, value, onChange }: { id: string; dashboard: AssistanceDashboard; messages: AssistanceMessages; value: string; onChange: (value: string) => void }) {
  // One company: nothing to choose, the form carries it.
  if (dashboard.organizations.length === 1) return <input type="hidden" name="organizationId" value={value} />;
  return (
    <WorkspaceField id={id} label={messages.organization} wide>
      <select id={id} name="organizationId" required value={value} onChange={(event) => onChange(event.currentTarget.value)}>
        {dashboard.organizations.map((organization) => (
          <option key={organization.id} value={organization.id}>
            {organization.name}
          </option>
        ))}
      </select>
    </WorkspaceField>
  );
}

/** Several choices are ticked, never picked with a key held down. Nothing to tick: the group is not shown. */
function CandidateChecks({ name, label, candidates, locale }: { name: string; label: string; candidates: readonly AssistanceCandidate[]; locale: "fr" | "ar" }) {
  if (!candidates.length) return null;
  return (
    <fieldset className="ws-form__wide">
      <legend>{label}</legend>
      <div className="ws-check-grid">
        {candidates.map((candidate) => (
          <label key={`${candidate.organizationId}-${candidate.id}`} className="ws-check">
            <input type="checkbox" name={name} value={candidate.id} />
            <span>{locale === "ar" ? candidate.labelAr : candidate.labelFr}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function DecisionForm({ suggestion, canDecide, locale, messages, idempotencyKey }: { suggestion: AssistanceSuggestion; canDecide: boolean; locale: "fr" | "ar"; messages: AssistanceMessages; idempotencyKey: string }) {
  const [state, action, pending] = useActionState(decideSuggestion, idleAssistanceAction);
  const rationaleId = `rationale-${suggestion.id}`;
  if (suggestion.status !== "PROPOSED") return null;
  if (!canDecide) return <p className="client-access-note">{messages.forbiddenAction}</p>;
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="suggestionId" value={suggestion.id} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <WorkspaceField id={rationaleId} label={messages.rationale} wide>
        <textarea id={rationaleId} name="rationale" required minLength={3} maxLength={1000} rows={2} />
      </WorkspaceField>
      <div className="ws-form__foot">
        <Button name="decision" value="ACCEPTED" disabled={pending} className="min-h-11">
          {messages.accept}
        </Button>
        <Button name="decision" value="REJECTED" variant="outline" disabled={pending} className="min-h-11">
          {messages.reject}
        </Button>
        <Feedback state={state} messages={messages} />
      </div>
    </form>
  );
}

function Panel({ id, Icon, tone, title, detail, children }: { id: string; Icon: typeof Sparkles; tone: "violet" | "coral" | "peach" | "mint"; title: string; detail?: string | undefined; children?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="ws-panel">
      <WorkspaceHeading id={id} Icon={Icon} tone={tone} title={title} detail={detail} />
      {children}
    </section>
  );
}

export function AssistancePanel({ dashboard, locale, messages, keys }: Props) {
  const [analysisState, analysisAction, analysisPending] = useActionState(runAnalysis, idleAssistanceAction);
  const [similarityState, similarityAction, similarityPending] = useActionState(compareAnomalies, idleAssistanceAction);
  const [analysisOrganization, setAnalysisOrganization] = useState(dashboard.organizations[0]?.id ?? "");
  const [similarityOrganization, setSimilarityOrganization] = useState(dashboard.organizations[0]?.id ?? "");
  const model = dashboard.model;
  const of = (candidates: readonly AssistanceCandidate[], organizationId: string) => candidates.filter((candidate) => candidate.organizationId === organizationId);
  const anomalies = of(dashboard.anomalyCandidates, similarityOrganization);
  const reassessments = of(dashboard.reassessmentCandidates, analysisOrganization);
  /** The name of what a suggestion talks about, when this page knows it. */
  const nameOf = (id: string | null) => {
    const found = id ? [...dashboard.serviceCandidates, ...dashboard.questionCandidates, ...dashboard.anomalyCandidates].find((candidate) => candidate.id === id) : undefined;
    return found ? (locale === "ar" ? found.labelAr : found.labelFr) : null;
  };
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 });

  return (
    <div className="client-stack">
      <Panel id="analysis-title" Icon={Sparkles} tone="violet" title={messages.analysisTitle} detail={messages.analysisHelp}>
        {model ? (
          <form action={analysisAction} className="ws-form">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="modelVersionId" value={model.id} />
            <input type="hidden" name="idempotencyKey" value={keys.analysis} />
            <OrganizationField id="analysis-organization" dashboard={dashboard} messages={messages} value={analysisOrganization} onChange={setAnalysisOrganization} />
            <WorkspaceField id="analysis-context" label={messages.context} wide>
              <select id="analysis-context" name="context">
                {Object.entries(messages.contexts).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </WorkspaceField>
            <WorkspaceField id="analysis-text" label={`${messages.inputText} (${messages.optional})`} hint={messages.inputTextHelp} wide>
              <textarea id="analysis-text" name="inputText" maxLength={1000} rows={3} aria-describedby="analysis-text-hint" />
            </WorkspaceField>
            <CandidateChecks name="serviceVersionIds" label={`${messages.serviceIds} (${messages.optional})`} candidates={of(dashboard.serviceCandidates, analysisOrganization)} locale={locale} />
            <CandidateChecks name="questionVersionIds" label={`${messages.questionIds} (${messages.optional})`} candidates={of(dashboard.questionCandidates, analysisOrganization)} locale={locale} />
            {reassessments.length > 0 ? (
              <WorkspaceField id="profile-reassessment-id" label={`${messages.reassessmentId} (${messages.optional})`} wide>
                <select id="profile-reassessment-id" name="profileReassessmentId">
                  <option value="">{messages.noReassessment}</option>
                  {reassessments.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {locale === "ar" ? candidate.labelAr : candidate.labelFr}
                    </option>
                  ))}
                </select>
              </WorkspaceField>
            ) : null}
            <div className="ws-form__foot">
              <Button disabled={analysisPending} className="min-h-11">
                {messages.analyze}
              </Button>
              <Feedback state={analysisState} messages={messages} />
            </div>
          </form>
        ) : (
          <p role="status" className="client-access-note">
            {messages.unavailableModel}
          </p>
        )}
      </Panel>

      {model && anomalies.length > 1 ? (
        <Panel id="similarity-title" Icon={GitCompareArrows} tone="peach" title={messages.similarityTitle} detail={messages.similarityHelp}>
          <form action={similarityAction} className="ws-form">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="modelVersionId" value={model.id} />
            <input type="hidden" name="idempotencyKey" value={keys.similarity} />
            <OrganizationField id="similarity-organization" dashboard={dashboard} messages={messages} value={similarityOrganization} onChange={setSimilarityOrganization} />
            <CandidateChecks name="anomalyIds" label={messages.anomalyIds} candidates={anomalies} locale={locale} />
            <div className="ws-form__foot">
              <Button disabled={similarityPending} className="min-h-11">
                {messages.compare}
              </Button>
              <Feedback state={similarityState} messages={messages} />
            </div>
          </form>
        </Panel>
      ) : null}

      <Panel id="suggestions-title" Icon={Lightbulb} tone="coral" title={messages.suggestionsTitle} detail={dashboard.suggestions.length ? messages.humanRequired : messages.noSuggestions}>
        {dashboard.suggestions.length ? (
          <ul className="ws-cards" data-wide>
            {dashboard.suggestions.map((suggestion) => {
              const organization = dashboard.organizations.find((item) => item.id === suggestion.organizationId);
              const target = nameOf(suggestion.targetId),
                related = nameOf(suggestion.relatedTargetId);
              const evidence = readableValue(suggestion.evidence, locale);
              return (
                <li key={suggestion.id}>
                  <div className="ws-cards__head">
                    <h3>{messages.kinds[suggestion.kind] ?? messages.suggestionsTitle}</h3>
                    <span className="client-status-chip" data-tone={suggestion.status === "PROPOSED" ? "peach" : suggestion.status === "ACCEPTED" ? "mint" : "coral"}>
                      {messages.statuses[suggestion.status]}
                    </span>
                  </div>
                  {target ? <p>{related ? `${target} · ${related}` : target}</p> : null}
                  <p>
                    {messages.score} : {percent.format(suggestion.scoreBasisPoints / 10000)}
                  </p>
                  {evidence ? (
                    <details className="ws-more">
                      <summary>{messages.evidence}</summary>
                      <p className="whitespace-pre-wrap">{evidence}</p>
                    </details>
                  ) : null}
                  <DecisionForm suggestion={suggestion} canDecide={organization?.canDecide ?? false} locale={locale} messages={messages} idempotencyKey={keys.decisions[suggestion.id]} />
                </li>
              );
            })}
          </ul>
        ) : null}
      </Panel>

      <Panel id="history-title" Icon={History} tone="mint" title={messages.histories} detail={dashboard.requests.length ? undefined : messages.noHistory}>
        {dashboard.requests.length ? (
          <ul className="ws-lines ws-lines--list">
            {dashboard.requests.map((request) => (
              <li key={request.id}>
                <span>
                  {messages.contexts[request.context]}
                  <small>{formatDateTimeCasablanca(request.createdAt, locale)}</small>
                </span>
                <span className="client-status-chip" data-tone={request.status === "FAILED" ? "coral" : "mint"}>
                  {messages.statuses[request.status]}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </Panel>
    </div>
  );
}
