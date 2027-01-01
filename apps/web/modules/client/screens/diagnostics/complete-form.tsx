"use client";

import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import { useActionState,useEffect,useRef,useState,type ReactNode,type ToggleEvent } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { ChevronDown,Sparkles } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { completeLatestAction,type State } from "./actions";
import type { Messages } from "./messages";

const idle: State = { status: "idle" };

function AnalysisDisclosure({ summary, initialOpen, children }: { summary: string; initialOpen: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <details
      id="analyse"
      className="client-card ws-disclosure"
      open={open}
      onToggle={(event: ToggleEvent<HTMLDetailsElement>) => {
        const next = event.currentTarget.open;
        if (next !== open) setOpen(next);
      }}
    >
      <summary>
        <span className="ws-icon" data-tone="violet" aria-hidden>
          <Sparkles className="size-5" />
        </span>
        <span className="ws-disclosure__text">
          <strong>{summary}</strong>
        </span>
        <ChevronDown aria-hidden className="ws-disclosure__mark size-5" />
      </summary>
      <div className="ws-disclosure__body">{children}</div>
    </details>
  );
}

export function CompleteForm({
  locale,
  organizations,
  questionnaireHref,
  m,
  keyValue,
  serviceChoices = [],
  disclosure,
  children,
}: {
  disclosure?: { summary: string; initialOpen: boolean };
  children?: ReactNode;
  serviceChoices?: readonly { id: string; name: string }[];
  locale: "fr" | "ar";
  organizations: readonly { id: string; name: string; latestAt: string }[];
  questionnaireHref: string;
  m: Messages;
  keyValue: string;
}) {
  const [state, action, pending] = useActionState(completeLatestAction, idle);
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.status !== "idle") feedback.current?.focus();
  }, [state]);
  const hasSubmittedAssessment = organizations.length > 0;
  const fr = locale === "fr";
  const form = hasSubmittedAssessment ? (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
      <p className="client-access-note ws-form__wide">{m.prepareDescription}</p>
      {organizations.length === 1 ? (
        <input type="hidden" name="organizationId" value={organizations[0]!.id} />
      ) : (
        <WorkspaceField id="analysis-organization" label={fr ? "Entreprise concernée" : "المؤسسة المعنية"}>
          <select id="analysis-organization" name="organizationId" required>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name} · {formatDateCasablanca(organization.latestAt, locale)}
              </option>
            ))}
          </select>
        </WorkspaceField>
      )}
      {serviceChoices.length > 0 ? (
        <WorkspaceField
          id="analysis-service"
          label={fr ? "Service à analyser (facultatif)" : "الخدمة المطلوب تحليلها (اختياري)"}
          hint={fr ? "À choisir seulement si le bilan ne désigne pas déjà un service." : "يُختار فقط إذا لم يحدد التقييم خدمة."}
        >
          <select id="analysis-service" name="analysisServiceId" defaultValue="" aria-describedby="analysis-service-hint">
            <option value="">{fr ? "Laisser le bilan décider" : "ترك القرار للتقييم"}</option>
            {serviceChoices.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.name}
              </option>
            ))}
          </select>
        </WorkspaceField>
      ) : null}
      <label className="ws-check">
        <input type="checkbox" name="confirmSnapshot" value="CONFIRMED" required />
        <span>
          <strong>{m.confirmAnalysis}</strong>
          <small>{m.recalculationNote}</small>
        </span>
      </label>
      <div className="ws-form__foot">
        <button type="submit" className="client-cta" disabled={pending}>
          {pending ? m.calculating : m.complete}
        </button>
      </div>
    </form>
  ) : (
    <div className="client-stack">
      <p>{m.noSubmittedAssessment}</p>
      <div className="ws-actions">
        <Link href={questionnaireHref} className="client-cta">
          {fr ? "Commencer le questionnaire" : "بدء الاستبيان"}
        </Link>
      </div>
    </div>
  );
  return (
    <section aria-label={m.prepareTitle} className="client-stack">
      {disclosure ? (
        <AnalysisDisclosure summary={disclosure.summary} initialOpen={disclosure.initialOpen}>
          {form}
          {children}
        </AnalysisDisclosure>
      ) : (
        <>
          <div className="client-card client-stack">
            <h2>{m.prepareTitle}</h2>
            {form}
          </div>
          {children}
        </>
      )}
      {state.status !== "idle" ? (
        <p ref={feedback} tabIndex={-1} role={state.status === "error" ? "alert" : "status"} aria-live="polite" className="ws-form__status">
          {state.status === "error" ? (
            state.reason === "VALIDATION" ? (
              m.validation
            ) : state.reason === "NO_SUBMITTED_ASSESSMENT" ? (
              m.noSubmittedAssessment
            ) : state.reason === "ANALYSIS_SCOPE_REQUIRED" ? (
              m.analysisScopeRequired
            ) : state.reason === "PUBLISHED_POLICY_REQUIRED" ? (
              m.publishedPolicyRequired
            ) : (
              m.error
            )
          ) : (
            <>
              {m.success}
              {state.diagnosticRunId ? (
                <>
                  <span> </span>
                  <Link
                    className="client-text-link"
                    href={`/${locale}/client/diagnostics/${state.diagnosticRunId}${state.organizationId ? `?${new URLSearchParams({ organizationId: state.organizationId })}` : ""}`}
                  >
                    {locale === "fr" ? "Consulter le rapport créé" : "عرض التقرير الذي تم إنشاؤه"}
                  </Link>
                </>
              ) : null}
            </>
          )}
        </p>
      ) : null}
    </section>
  );
}
