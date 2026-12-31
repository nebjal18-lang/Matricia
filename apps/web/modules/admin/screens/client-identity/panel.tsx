"use client";

import Link from "@/modules/shared/ui/intent-link";
import { useActionState,useId } from "react";

import { CheckCircle2,FileText,ScanSearch } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { formatCivilDay } from "@/modules/shared/lib/format/display";
import { DocumentReviewForm } from "@/modules/admin/screens/client-identity/document-review-form";
import { reviewClientIdentity } from "@/modules/admin/screens/client-identity/actions";
import type { ClientIdentityMessages } from "@/modules/admin/screens/client-identity/messages";
import {
type ClientIdentityContext,
type ClientIdentityState,
} from "@/modules/admin/screens/client-identity/model";
import { OrganizationIdentityBlock } from "@/modules/shared/ui/organization-identity";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

type Props = {
  data: ClientIdentityContext;
  locale: Locale;
  requestKey: string;
  /** One key per document that waits for an opinion. */
  documentKeys?: Record<string, string>;
  messages: ClientIdentityMessages;
};

function chipTone(status: string): "mint" | "peach" | "coral" | "violet" {
  if (status === "VERIFIED" || status === "CLEAN") return "mint";
  if (["REJECTED", "INFECTED", "FAILED", "SUSPENDED"].includes(status)) return "coral";
  return ["PENDING_REVIEW", "PENDING", "UNDER_REVIEW", "DOCUMENTS_REQUIRED", "QUESTION_REQUIRED"].includes(status) ? "peach" : "violet";
}

export function ClientIdentityPanel({ data, locale, requestKey, documentKeys = {}, messages }: Props) {
  const formId = useId();
  const [state, action, pending] = useActionState(
    reviewClientIdentity,
    { status: "idle" } as ClientIdentityState,
  );
  const display = data.profile_display;
  const canMutate = display.can_mutate !== false;
  const ready =
    data.identity_snapshot.documents.length === 3 &&
    data.identity_snapshot.documents.every(
      (doc) => doc.status === "VERIFIED" && doc.scan_status === "CLEAN",
    );
  const caseStatusLabel =
    messages.statuses[data.status as keyof typeof messages.statuses] ?? data.status;
  const decisionHref = `/${locale}/administration/conformite-clients/${data.compliance_case_id}`;

  const errorMessage =
    state.status === "error"
      ? state.reason === "STALE"
        ? messages.errors.STALE
        : state.reason === "DOCUMENTS_REQUIRED"
          ? messages.errors.DOCUMENTS_REQUIRED
          : state.reason === "VALIDATION"
            ? messages.errors.VALIDATION
            : state.reason === "FORBIDDEN"
              ? messages.errors.FORBIDDEN
              : messages.errors.FAILED
      : null;

  return (
    <div className="client-stack">
      <section className="client-card client-stack" aria-labelledby={`${formId}-company`}>
        <WorkspaceHeading id={`${formId}-company`} Icon={ScanSearch} title={data.identity_snapshot.legal_name} detail={messages.disclaimer}>
          <span className="client-status-chip" data-tone={chipTone(data.status)}>{caseStatusLabel}</span>
        </WorkspaceHeading>
      </section>

      <OrganizationIdentityBlock
        locale={locale}
        idPrefix={`${formId}-org`}
        identity={{
          legalName: data.identity_snapshot.legal_name,
          displayName: display.display_name,
          countryCode: data.identity_snapshot.country_code,
          legalForm: display.legal_form,
          incorporationDate: display.incorporation_date,
          activity: display.activity,
          sector: display.sector,
          registeredCity: display.registered_city,
          registeredAddress: display.registered_address,
          identifiers: data.identity_snapshot.identifiers,
          representative: display.representative,
        }}
      />

      <div className="client-stack">
        <article className="client-card client-stack" id="documents">
          <WorkspaceHeading id={`${formId}-docs`} Icon={FileText} tone="peach" title={messages.documents} detail={messages.missingDocs} />
          {data.identity_snapshot.documents.length === 0 ? (
            <WorkspaceEmpty Icon={FileText} title={messages.noDocuments} detail={messages.noDocumentsDetail} />
          ) : (
            <ul className="ws-cards">
              {data.identity_snapshot.documents.map((doc) => {
                const typeLabel =
                  messages.documentTypes[doc.type as keyof typeof messages.documentTypes] ??
                  doc.type;
                const docStatus =
                  messages.documentStatuses[
                    doc.status as keyof typeof messages.documentStatuses
                  ] ?? doc.status;
                const scanStatus =
                  messages.scanStatuses[doc.scan_status as keyof typeof messages.scanStatuses] ??
                  doc.scan_status;
                return (
                  <li key={doc.id}>
                    <div className="ws-cards__head"><h3>{typeLabel}</h3><span className="client-status-chip" data-tone={chipTone(doc.status)}>{docStatus}</span></div>
                    <dl className="ws-lines">
                      <div><dt>{messages.scanStatus}</dt><dd>{scanStatus}</dd></div>
                      <div><dt>{messages.version}</dt><dd>{doc.version}</dd></div>
                      <div><dt>{messages.expires}</dt><dd>{doc.expires_on ? formatCivilDay(doc.expires_on.slice(0, 10), locale) : "—"}</dd></div>
                    </dl>
                    <a className="client-ghost-link" href={`/api/client/documents/${doc.id}`} target="_blank" rel="noopener noreferrer">{messages.openDocument}</a>
                    {canMutate && doc.status === "PENDING_REVIEW" && doc.scan_status === "CLEAN" && documentKeys[doc.id] ? <DocumentReviewForm document={doc} locale={locale} idempotencyKey={documentKeys[doc.id]!} /> : null}
                  </li>
                );
              })}
            </ul>
          )}
          {!ready && data.identity_snapshot.documents.length ? <p className="client-access-note" data-tone="coral" role="status">{messages.waitingDocs}</p> : null}
        </article>

        {canMutate ? (
          <article className="client-card client-stack">
            <WorkspaceHeading id={`${formId}-review`} Icon={CheckCircle2} tone="mint" title={messages.review} />
            <form action={action} className="ws-form" noValidate>
              <input type="hidden" name="caseId" value={data.compliance_case_id} />
              <input type="hidden" name="caseVersion" value={String(data.case_row_version)} />
              <input type="hidden" name="profileVersion" value={String(data.profile_version)} />
              <input type="hidden" name="identityHash" value={data.identity_hash} />
              <input
                type="hidden"
                name="documents"
                value={JSON.stringify(data.identity_snapshot.documents.map((doc) => doc.id))}
              />
              <input type="hidden" name="idempotencyKey" value={requestKey} />
              <input type="hidden" name="locale" value={locale} />

              <label className="ws-check">
                <input
                  type="checkbox"
                  name="confirmed"
                  value="yes"
                  required
                  disabled={pending || !ready}
                />
                <span>{messages.confirm}</span>
              </label>

              <WorkspaceField id={`${formId}-reason`} label={messages.reason} wide><textarea
                  id={`${formId}-reason`}
                  name="reason"
                  rows={4}
                  minLength={10}
                  maxLength={2000}
                  required
                  disabled={pending || !ready}
                /></WorkspaceField>

              <div className="ws-form__foot">
                <button type="submit" className="admin-primary-cta" disabled={pending || !ready}>
                  {pending ? messages.submitting : messages.submit}
                </button>
                <Link className="admin-soft-cta" href={decisionHref}>
                  {messages.backDecision}
                </Link>
              </div>

              {errorMessage ? (
                <p className="client-access-note" data-tone="coral" role="alert">
                  {errorMessage}
                </p>
              ) : null}
              {state.status === "success" ? (
                <p className="client-access-note" role="status">
                  {messages.success}
                </p>
              ) : null}
            </form>
          </article>
        ) : (
          <article className="client-card client-stack">
            <WorkspaceHeading id={`${formId}-readonly`} Icon={CheckCircle2} title={messages.review} />
            <p className="client-access-note" role="status">
              {messages.readOnly}
            </p>
            <Link className="admin-soft-cta" href={decisionHref}>
              {messages.backDecision}
            </Link>
          </article>
        )}
      </div>
    </div>
  );
}
