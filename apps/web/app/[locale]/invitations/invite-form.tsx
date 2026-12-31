"use client";

import { useActionState,useId,useState } from "react";
import { Button } from "@/modules/shared/ui/button";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { createInvitation,type InvitationActionState,type InvitationOrganization,type InvitationRole,type InvitationRoleKind } from "./actions";
import type { InvitationMessages } from "./messages";

const initialState: InvitationActionState = { status: "idle" };
const rolesByKind: Record<InvitationRoleKind, InvitationRole[]> = {
  CLIENT: ["CLIENT_OWNER", "CLIENT_ADMIN", "CLIENT_BUYER", "CLIENT_ACCOUNTING", "CLIENT_MEMBER", "CLIENT_VIEWER"],
  PROVIDER: ["PROVIDER_OWNER", "PROVIDER_MANAGER", "PROVIDER_SALES", "PROVIDER_TECHNICIAN", "PROVIDER_ACCOUNTING", "PROVIDER_VIEWER"],
  FRANCHISE: ["FRANCHISE_OWNER", "FRANCHISE_MANAGER", "FRANCHISE_EXPERT", "FRANCHISE_PROVIDER_MANAGER", "FRANCHISE_ACCOUNTING", "FRANCHISE_VIEWER"],
};

export function InviteForm({ locale, organizations, messages, idempotencyKey }: { locale: Locale; organizations: InvitationOrganization[]; messages: InvitationMessages; idempotencyKey: string }) {
  const [state, action, pending] = useActionState(createInvitation, initialState);
  const statusId = useId();
  const error =
    state.status === "error"
      ? state.reason === "VALIDATION"
        ? messages.createErrors.validation
        : state.reason === "UNAUTHENTICATED"
          ? messages.createErrors.unauthenticated
          : messages.createErrors.generic
      : null;

  const [organizationId, setOrganizationId] = useState(organizations[0]?.id ?? "");
  const selected = organizations.find((organization) => organization.id === organizationId) ?? organizations[0];
  if (!selected) return <p className="client-access-note">{messages.noEligibleOrganization}</p>;
  if (state.status === "success") {
    return (
      <div role="status" className="client-stack">
        <p className="client-access-note">{messages.sent}</p>
        <Button type="button" variant="outline" className="justify-self-start" onClick={() => window.location.reload()}>{messages.createAnother}</Button>
      </div>
    );
  }
  const roles = selected.kinds.flatMap((kind) => rolesByKind[kind]);

  return (
    <form action={action} className="ws-form" aria-describedby={statusId} noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      {organizations.length === 1 ? <input type="hidden" name="organizationId" value={selected.id} /> : (
        <WorkspaceField id="invitation-organization" label={messages.organizationLabel}>
          <select id="invitation-organization" name="organizationId" required value={selected.id} onChange={(event) => setOrganizationId(event.target.value)}>
            {organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.displayName}</option>)}
          </select>
        </WorkspaceField>
      )}
      <WorkspaceField id="invited-email" label={messages.userIdLabel} hint={messages.userIdHint}>
        <input id="invited-email" name="invitedEmail" type="email" inputMode="email" autoComplete="email" required dir="ltr" spellCheck={false} autoCapitalize="none" autoCorrect="off" aria-describedby="invited-email-hint" />
      </WorkspaceField>
      <WorkspaceField id="invitation-expiry" label={messages.expiryLabel}>
        <select id="invitation-expiry" name="expiryDays" defaultValue="7" required>
          {(["1", "7", "14", "30"] as const).map((days) => <option key={days} value={days}>{messages.expiry[days]}</option>)}
        </select>
      </WorkspaceField>
      <fieldset key={selected.id} className="ws-panel ws-form__wide">
        <legend>{messages.rolesLegend}</legend>
        <div className="ws-checklist">
          {roles.map((role) => <label key={role} className="ws-check"><input name="roleCodes" value={role} type="checkbox" /><span>{messages.roles[role]}</span></label>)}
        </div>
      </fieldset>
      <div className="ws-form__foot">
        <Button type="submit" disabled={pending}>{pending ? messages.sending : messages.send}</Button>
        <p id={statusId} role={error ? "alert" : "status"} aria-live="polite">{error ?? ""}</p>
      </div>
    </form>
  );
}
