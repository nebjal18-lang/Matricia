"use client";

import { BadgeCheck, FileText, UserRoundCheck } from "lucide-react";
import Link from "@/modules/shared/ui/intent-link";
import { useActionState, useId } from "react";
import { adminStatusLabel } from "@/modules/admin/data/spaces/technical-labels";
import { revalidateProviderIdentity } from "@/modules/admin/screens/provider-identity/actions";
import { getProviderIdentityMessages, type ProviderIdentityMessages } from "@/modules/admin/screens/provider-identity/messages";
import type { ProviderIdentityReview, ProviderIdentityReviewState } from "@/modules/admin/screens/provider-identity/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { OrganizationIdentityBlock } from "@/modules/shared/ui/organization-identity";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceEmpty, WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

type Props = {
  data: ProviderIdentityReview;
  locale: Locale;
  requestKey: string;
  messages?: ProviderIdentityMessages;
};

export function ProviderIdentityReviewPanel({ data, locale, requestKey, messages: messagesProp }: Props) {
  const formId = useId();
  const m = messagesProp ?? getProviderIdentityMessages(locale);
  const [state, action, pending] = useActionState(revalidateProviderIdentity, { status: "idle" } as ProviderIdentityReviewState);
  const profile = data.canonical_organization_profile?.profile;
  const legal = data.canonical_client_legal_profile;
  const ready = Boolean(data.document_version_ids && data.company_decision_id);
  const address = profile?.registered_address ?? (legal?.registered_address as { line1?: string; city?: string; postal_code?: string; country_code?: string } | null | undefined);

  return (
    <div className="client-page">
      <section className="client-card client-stack" aria-labelledby={`${formId}-who`}>
        <WorkspaceHeading id={`${formId}-who`} Icon={UserRoundCheck} tone="mint" title={data.identity_snapshot.legal_name} detail={profile ? m.declarations : undefined}>
          <span className="client-status-chip" data-tone={data.currently_verified ? "mint" : "peach"}>{data.currently_verified ? m.verified : m.revalidation}</span>
          <span className="client-status-chip" data-tone="sky">{adminStatusLabel(data.organization_status, locale)}</span>
          <Link className="admin-soft-cta" href={`/${locale}/administration/providers/${data.organization_id}`}>{m.record}</Link>
        </WorkspaceHeading>
      </section>

      <OrganizationIdentityBlock
        locale={locale}
        idPrefix={`${formId}-provider`}
        identity={{
          legalName: data.identity_snapshot.legal_name,
          displayName: data.identity_snapshot.legal_name,
          countryCode: data.identity_snapshot.country_code,
          legalForm: profile?.legal_form ?? legal?.legal_form,
          incorporationDate: profile?.incorporation_date,
          activity: profile?.activity,
          sector: profile?.sector,
          registeredCity: profile?.registered_city ?? legal?.registered_city,
          registeredAddress: address ?? null,
          identifiers: data.identity_snapshot.identifiers,
          representative: profile?.representative,
        }}
      />

      <section className="client-card client-stack" aria-labelledby={`${formId}-docs`}>
        <WorkspaceHeading id={`${formId}-docs`} Icon={FileText} tone="peach" title={m.documents} detail={data.document_version_ids ? m.documentsHint : undefined} />
        {data.document_version_ids ? (
          <ul className="ws-lines ws-lines--list">
            {data.document_version_ids.map((id, index) => (
              <li key={id}>
                <strong>{m.documentNames[index] ?? m.documents}</strong>
                <a className="admin-soft-cta" href={`/api/provider/documents/${id}`} target="_blank" rel="noopener noreferrer" aria-label={`${m.openDocument} : ${m.documentNames[index] ?? m.documents}`}>{m.openDocument}</a>
              </li>
            ))}
          </ul>
        ) : (
          <WorkspaceEmpty Icon={FileText} title={m.missingDocs} detail={m.missingDocsHint}>
            <Link className="admin-primary-cta" href={`/${locale}/administration/capacite`}>{m.checkDocuments}</Link>
          </WorkspaceEmpty>
        )}
      </section>

      {ready ? (
        <section className="client-card client-stack" aria-labelledby={`${formId}-review`}>
          <WorkspaceHeading id={`${formId}-review`} Icon={BadgeCheck} title={m.decision} />
          <form action={action} className="ws-form">
            <input type="hidden" name="organizationId" value={data.organization_id} />
            <input type="hidden" name="organizationVersion" value={String(data.organization_row_version)} />
            <input type="hidden" name="profileVersion" value={String(data.profile_row_version)} />
            <input type="hidden" name="identityHash" value={data.identity_hash} />
            <input type="hidden" name="decisionId" value={data.company_decision_id ?? ""} />
            <input type="hidden" name="idempotencyKey" value={requestKey} />
            <input type="hidden" name="locale" value={locale} />
            <label className="ws-check ws-form__wide">
              <input type="checkbox" name="confirmed" value="yes" required />
              <span>{m.confirm}</span>
            </label>
            <WorkspaceField id={`${formId}-reason`} label={m.reason} hint={m.reasonHint} wide>
              <textarea id={`${formId}-reason`} name="reason" rows={4} minLength={10} maxLength={2000} required aria-describedby={`${formId}-reason-hint`} />
            </WorkspaceField>
            <div className="ws-form__foot">
              <button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? m.submitting : m.submit}</button>
              <Link className="client-ghost-link" href={`/${locale}/administration/providers`}>{m.backProviders}</Link>
            </div>
            {state.status === "idle" ? null : (
              <p className="ws-form__status" role={state.status === "error" ? "alert" : "status"}>{state.status === "error" ? m.errors[state.reason] : m.success}</p>
            )}
          </form>
        </section>
      ) : null}
    </div>
  );
}
