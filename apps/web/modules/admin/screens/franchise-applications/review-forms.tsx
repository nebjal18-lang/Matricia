"use client";
import { franchiseReviewAvailability } from "../../../../../../packages/workflows/src/franchise-review";

import { useActionState,useId,useState } from "react";
import {
bindFranchiseApplicationMandate,
decideFranchiseApplicationMandate,
linkFranchiseApplicationOrganization,
proposeFranchiseFromApplication,
resendFranchiseInvitationCode,
reviewFranchiseApplication,
type FranchiseApplicationReviewState,
} from "./actions";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { isFranchiseApplicationOpen } from "./model";

const idle: FranchiseApplicationReviewState = { status: "idle" };

export type FranchiseApplicationReviewCopy = {
  reason: string; reasonHint: string; company: string; documents: string; close: string; link: string; organization: string; noOrganization: string;
  nextStepLinkOrg: string; documentsBlocked: string;
  bind: string; franchise: string; pending: string; denied: string; conflict: string; unavailable: string; saved: string; mfa: string;
  mailed: string; notMailed: string; propose: string; proposeTitle: string; itRule: string; entryFee: string; entryFeeMode: string;
  entryFeeTerm: string; mandateTerm: string; conditions: string; modes: Record<"UPFRONT" | "INSTALLMENT" | "REVENUE_WITHHOLDING", string>;
  approveTitle: string; approve: string; reject: string; fourEyes: string; resend: string; resendTitle: string;
};
export type FranchiseApplicationReviewModel = {
  id: string;
  status: string;
  rowVersion: number;
  organizationId: string | null;
  franchiseId: string | null;
  isIt: boolean;
  organizations: Array<{ id: string; name: string }>;
  franchises: Array<{ id: string; label: string }>;
  approval: { id: string; rowVersion: number; requestedByMe: boolean } | null;
  invitationId: string | null;
  invitationPending: boolean;
};

function Notice({ state, copy }: { state: FranchiseApplicationReviewState; copy: FranchiseApplicationReviewCopy }) {
  if (state.status === "idle") return null;
  if (state.status === "success") return <p role="status" className="client-access-note">{copy.saved}{state.mailed === undefined ? "" : ` ${state.mailed ? copy.mailed : copy.notMailed}`}</p>;
  const text = { DENIED: copy.denied, CONFLICT: copy.conflict, VALIDATION: copy.reason, MFA_REQUIRED: copy.mfa, UNAVAILABLE: copy.unavailable }[state.reason];
  return <p role="alert" className="client-access-note" data-tone="coral">{text}</p>;
}

function Hidden({ locale, application }: { locale: "fr" | "ar"; application: FranchiseApplicationReviewModel }) {
  return <><input type="hidden" name="locale" value={locale} /><input type="hidden" name="applicationId" value={application.id} /><input type="hidden" name="rowVersion" value={application.rowVersion} /></>;
}

function ProposeMandate({ locale, application, copy, idempotencyKey }: { locale: "fr" | "ar"; application: FranchiseApplicationReviewModel; copy: FranchiseApplicationReviewCopy; idempotencyKey: string }) {
  const [state, action, pending] = useActionState(proposeFranchiseFromApplication, idle);
  const [mode, setMode] = useState<"UPFRONT" | "INSTALLMENT" | "REVENUE_WITHHOLDING">("UPFRONT");
  const prefix = `propose-${application.id}`;
  return (
    <details className="admin-franchise-action" open>
      <summary>{copy.proposeTitle}</summary>
      <form action={action} className="admin-franchise-action__body ws-form">
        <Hidden locale={locale} application={application} />
        <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
        {application.isIt ? (
          <><p className="ws-form__wide">{copy.itRule}</p><input type="hidden" name="entryFeeMode" value="EXEMPT" /><input type="hidden" name="entryFee" value="0" /><input type="hidden" name="entryFeeTermMonths" value="0" /></>
        ) : (
          <>
            <WorkspaceField id={`${prefix}-fee`} label={copy.entryFee}><input id={`${prefix}-fee`} name="entryFee" required inputMode="decimal" dir="ltr" /></WorkspaceField>
            <WorkspaceField id={`${prefix}-mode`} label={copy.entryFeeMode}><select id={`${prefix}-mode`} name="entryFeeMode" value={mode} onChange={(event) => setMode(event.target.value as typeof mode)}>
              {(["UPFRONT", "INSTALLMENT", "REVENUE_WITHHOLDING"] as const).map((value) => <option key={value} value={value}>{copy.modes[value]}</option>)}
            </select></WorkspaceField>
            {mode === "UPFRONT" ? <input type="hidden" name="entryFeeTermMonths" value="0" /> : (
              <><WorkspaceField id={`${prefix}-term`} label={copy.entryFeeTerm}><input id={`${prefix}-term`} name="entryFeeTermMonths" type="number" min={1} max={6} required defaultValue={3} /></WorkspaceField></>
            )}
          </>
        )}
        <WorkspaceField id={`${prefix}-duration`} label={copy.mandateTerm}><input id={`${prefix}-duration`} name="mandateTermMonths" type="number" min={12} max={120} required defaultValue={36} /></WorkspaceField>
        <WorkspaceField id={`${prefix}-conditions`} label={copy.conditions} wide><textarea id={`${prefix}-conditions`} name="specialConditions" maxLength={2000} rows={3} /></WorkspaceField>
        <WorkspaceField id={`${prefix}-reason`} label={copy.reason} wide><input id={`${prefix}-reason`} name="reason" required minLength={3} maxLength={1000} /></WorkspaceField>
        <button disabled={pending || state.status === "success"} className="admin-primary-cta">{pending ? copy.pending : copy.propose}</button>
        <Notice state={state} copy={copy} />
      </form>
    </details>
  );
}

function ApproveMandate({ locale, application, copy, idempotencyKey }: { locale: "fr" | "ar"; application: FranchiseApplicationReviewModel; copy: FranchiseApplicationReviewCopy; idempotencyKey: string }) {
  const [state, action, pending] = useActionState(decideFranchiseApplicationMandate, idle);
  if (!application.approval || !application.invitationId) return null;
  const reasonId = `approve-${application.id}-reason`;
  return (
    <details className="admin-franchise-action" open>
      <summary>{copy.approveTitle}</summary>
      <form action={action} className="admin-franchise-action__body ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="applicationId" value={application.id} />
        <input type="hidden" name="invitationId" value={application.invitationId} />
        <input type="hidden" name="approvalRequestId" value={application.approval.id} />
        <input type="hidden" name="rowVersion" value={application.approval.rowVersion} />
        <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
        {application.approval.requestedByMe ? <p className="ws-form__wide">{copy.fourEyes}</p> : (
          <>
            <WorkspaceField id={reasonId} label={copy.reason} wide><input id={reasonId} name="reason" required minLength={3} maxLength={1000} /></WorkspaceField>
            <div className="flex flex-wrap gap-2">
              <button name="decision" value="APPROVE" disabled={pending || state.status === "success"} className="admin-primary-cta">{pending ? copy.pending : copy.approve}</button>
              <button name="decision" value="REJECT" disabled={pending || state.status === "success"} className="admin-soft-cta">{copy.reject}</button>
            </div>
          </>
        )}
        <Notice state={state} copy={copy} />
      </form>
    </details>
  );
}

function ResendCode({ locale, application, copy, idempotencyKey }: { locale: "fr" | "ar"; application: FranchiseApplicationReviewModel; copy: FranchiseApplicationReviewCopy; idempotencyKey: string }) {
  const [state, action, pending] = useActionState(resendFranchiseInvitationCode, idle);
  const reasonId = `resend-${application.id}-reason`;
  return (
    <details className="admin-franchise-action">
      <summary>{copy.resendTitle}</summary>
      <form action={action} className="admin-franchise-action__body ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="applicationId" value={application.id} />
        <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
        <WorkspaceField id={reasonId} label={copy.reason} wide><input id={reasonId} name="reason" required minLength={3} maxLength={1000} /></WorkspaceField>
        <button disabled={pending || state.status === "success"} className="admin-soft-cta">{pending ? copy.pending : copy.resend}</button>
        <Notice state={state} copy={copy} />
      </form>
    </details>
  );
}

export function FranchiseApplicationReview({ locale, application, copy, keys }: { locale: "fr" | "ar"; application: FranchiseApplicationReviewModel; copy: FranchiseApplicationReviewCopy; keys: { propose: string; approve: string; resend: string } }) {
  const [review, reviewAction, reviewPending] = useActionState(reviewFranchiseApplication, idle);
  const [link, linkAction, linkPending] = useActionState(linkFranchiseApplicationOrganization, idle);
  const [bind, bindAction, bindPending] = useActionState(bindFranchiseApplicationMandate, idle);
  const [reasonValue, setReasonValue] = useState("");
  const [reasonTouched, setReasonTouched] = useState(false);
  const reasonInvalid = reasonTouched && reasonValue.trim().length < 3;
  const open = isFranchiseApplicationOpen(application.status);
  const { needsOrganization, canPropose, canApprove, canResend, missingPrerequisites } = franchiseReviewAvailability(application);
  const reasonFieldId = useId();
  if (!open && !needsOrganization && !canPropose && !canApprove && !canResend && !missingPrerequisites) return null;
  const prefix = `review-${application.id}`;
  return (
    <div className="admin-franchise-review" data-status={application.status}>
      {needsOrganization ? (
        <p className="admin-franchise-review__next" role="status" data-tone="high">{copy.nextStepLinkOrg}</p>
      ) : null}
      {open ? (
        <form
          action={reviewAction}
          className="ws-form"
          onSubmit={(event) => {
            setReasonTouched(true);
            if (reasonValue.trim().length < 3) event.preventDefault();
          }}
        >
          <Hidden locale={locale} application={application} />
          <WorkspaceField id={`${prefix}-reason`} label={copy.reason} hint={copy.reasonHint} wide>
            <input
              id={`${prefix}-reason`}
              name="reason"
              required
              minLength={3}
              maxLength={1000}
              aria-describedby={`${prefix}-reason-hint${reasonInvalid ? ` ${reasonFieldId}-error` : ""}`}
              aria-invalid={reasonInvalid ? true : undefined}
              value={reasonValue}
              onChange={(event) => setReasonValue(event.target.value)}
              onBlur={() => setReasonTouched(true)}
            />
          </WorkspaceField>
          {reasonInvalid ? <p id={`${reasonFieldId}-error`} role="alert" className="client-access-note" data-tone="coral">{copy.reasonHint}</p> : null}
          <div className="ws-form__foot">
              {application.status === "REGISTERED" ? <button name="toStatus" value="COMPANY_REVIEW" disabled={reviewPending} className="admin-primary-cta">{reviewPending ? copy.pending : copy.company}</button> : null}
              {application.status === "COMPANY_REVIEW" ? <button name="toStatus" value="DOCUMENT_REVIEW" disabled={reviewPending} className="admin-primary-cta">{copy.documents}</button> : null}
              <button name="toStatus" value="CLOSED" disabled={reviewPending} className="admin-soft-cta">{copy.close}</button>
            </div>
          {application.status === "DOCUMENT_REVIEW" && needsOrganization ? <p className="admin-franchise-review__hint" role="status">{copy.documentsBlocked}</p> : null}
          <Notice state={review} copy={copy} />
        </form>
      ) : null}
      {needsOrganization ? (
        application.organizations.length ? (
          <details className="admin-franchise-action" open>
            <summary>{copy.link}</summary>
            <form action={linkAction} className="admin-franchise-action__body ws-form">
              <Hidden locale={locale} application={application} />
              <WorkspaceField id={`${prefix}-organization`} label={copy.organization}><select id={`${prefix}-organization`} name="organizationId" required>
                {application.organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}
              </select></WorkspaceField>
              <WorkspaceField id={`${prefix}-link-reason`} label={copy.reason} hint={copy.reasonHint} wide><input id={`${prefix}-link-reason`} aria-describedby={`${prefix}-link-reason-hint`} name="reason" required minLength={3} maxLength={1000} /></WorkspaceField>
              <button disabled={linkPending} className="admin-primary-cta">{linkPending ? copy.pending : copy.link}</button>
              <Notice state={link} copy={copy} />
            </form>
          </details>
        ) : (
          <p className="admin-franchise-review__hint" role="status">
            {copy.noOrganization}{" "}
            <a className="client-text-link" href={`/${locale}/franchise/candidature`}>{locale === "ar" ? "فتح مسار المترشح" : "Ouvrir le parcours candidat"}</a>
          </p>
        )
      ) : null}
      {canPropose ? (
        <>
          <ProposeMandate locale={locale} application={application} copy={copy} idempotencyKey={keys.propose} />
          {application.franchises.length ? (
            <details className="admin-franchise-action">
              <summary>{copy.bind}</summary>
              <form action={bindAction} className="admin-franchise-action__body ws-form">
                <Hidden locale={locale} application={application} />
                <WorkspaceField id={`${prefix}-franchise`} label={copy.franchise}><select id={`${prefix}-franchise`} name="franchiseId" required>
                  {application.franchises.map((franchise) => <option key={franchise.id} value={franchise.id}>{franchise.label}</option>)}
                </select></WorkspaceField>
                <WorkspaceField id={`${prefix}-bind-reason`} label={copy.reason} wide><input id={`${prefix}-bind-reason`} name="reason" required minLength={3} maxLength={1000} /></WorkspaceField>
                <button disabled={bindPending} className="admin-primary-cta">{bindPending ? copy.pending : copy.bind}</button>
                <Notice state={bind} copy={copy} />
              </form>
            </details>
          ) : null}
        </>
      ) : null}
      {missingPrerequisites ? <p role="alert" className="client-access-note" data-tone="coral">{locale === "fr" ? "Mandat incomplet : approbation ou invitation persistée manquante. Vérifiez le dossier avant de poursuivre." : "التفويض غير مكتمل: الموافقة أو الدعوة المحفوظة مفقودة. تحققوا من الملف قبل المتابعة."}</p> : null}
      {canApprove ? <ApproveMandate locale={locale} application={application} copy={copy} idempotencyKey={keys.approve} /> : null}
      {canResend ? <ResendCode locale={locale} application={application} copy={copy} idempotencyKey={keys.resend} /> : null}
    </div>
  );
}
