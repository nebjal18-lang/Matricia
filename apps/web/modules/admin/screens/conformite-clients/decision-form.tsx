"use client";

import { useActionState,useId,useState } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { decideClientCompliance,type ComplianceDecision,type ComplianceDecisionState } from "./actions";
import type { ComplianceMessages } from "./messages";

const initialState: ComplianceDecisionState = { status: "idle" };
const decisions = ["VERIFIED", "QUESTION_REQUIRED", "REJECTED"] as const;

/**
 * The three decisions the database knows, none chosen in advance. There is no draft and no private note:
 * nothing in the schema keeps them, and a button that says otherwise would record a decision.
 */
export function ComplianceDecisionForm({
  complianceCaseId,
  idempotencyKey,
  locale,
  messages,
}: {
  complianceCaseId: string;
  idempotencyKey: string;
  locale: Locale;
  messages: ComplianceMessages;
}) {
  const [state, action, pending] = useActionState(decideClientCompliance, initialState);
  const [decision, setDecision] = useState<ComplianceDecision | null>(null);
  const statusId = useId();
  const reasonHintId = useId();
  const reasonRequired = decision === "QUESTION_REQUIRED" || decision === "REJECTED";
  const error = state.status === "error"
    ? state.reason === "VALIDATION" ? messages.errors.validation
      : state.reason === "UNAUTHENTICATED" ? messages.errors.unauthenticated
        : state.reason === "MFA_REQUIRED" ? messages.errors.mfa
          : state.reason === "FORBIDDEN" ? messages.errors.forbidden
            : messages.errors.generic
    : null;

  if (state.status === "success") {
    return <p role="status" className="admin-banner" data-tone="ok">{messages.successes[state.decision]}</p>;
  }
  return (
    <form action={action} className="ws-form" aria-describedby={statusId}>
      <input type="hidden" name="complianceCaseId" value={complianceCaseId} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <input type="hidden" name="locale" value={locale} />
      <fieldset className="ws-form__wide">
        <legend>{messages.decision} *</legend>
        <div className="ws-check-grid">
          {decisions.map((value) => (
            <label key={value} className="ws-check">
              <input type="radio" name="decision" value={value} required checked={decision === value} onChange={() => setDecision(value)} /><span>{messages.decisions[value]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="ws-field ws-form__wide">
        <label htmlFor={"reason-" + complianceCaseId}>{messages.reason}{reasonRequired ? " *" : ""}</label>
        <textarea
          id={"reason-" + complianceCaseId}
          name="reasonPublic"
          minLength={reasonRequired ? 3 : undefined}
          maxLength={1000}
          required={reasonRequired}
          rows={4}
          aria-describedby={reasonHintId}
        />
        <small id={reasonHintId}>{messages.reasonHint}</small>
      </div>
      <label className="ws-check ws-form__wide">
        <input type="checkbox" name="confirmed" value="yes" required />
        <span>{messages.confirm}</span>
      </label>
      <div className="ws-form__foot">
        <button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? messages.submitting : messages.submit}</button>
      </div>
      <p id={statusId} role={error ? "alert" : "status"} aria-live="polite" className="ws-form__status">{error ?? ""}</p>
    </form>
  );
}
