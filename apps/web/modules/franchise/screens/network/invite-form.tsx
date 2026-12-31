"use client";
import { ListPlus,MailPlus } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

import Link from "@/modules/shared/ui/intent-link";
import { NetworkInvitationStatusPanel } from "./invitation-status-panel";
import { networkInvitationCopy } from "./invitation-copy";
import { useActionState,useId } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Textarea } from "@/modules/shared/ui/textarea";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { importFranchiseProviders,inviteFranchiseProvider,type FranchiseInviteState } from "./actions";

const idle: FranchiseInviteState = { status: "idle" };
const sources = {
  fr: [
    { value: "INVITE", label: "Invitation directe" },
    { value: "DIRECT", label: "Contact connu" },
    { value: "REFERRAL", label: "Recommandation" },
    { value: "EVENT", label: "Événement" },
  ],
  ar: [
    { value: "INVITE", label: "دعوة مباشرة" },
    { value: "DIRECT", label: "تواصل معروف" },
    { value: "REFERRAL", label: "توصية" },
    { value: "EVENT", label: "فعالية" },
  ],
} as const;

function Feedback({ state, locale }: { state: FranchiseInviteState; locale: Locale }) {
  const c = franchiseCopy(locale);
  const n = networkInvitationCopy(locale);
  const value =
    state.status === "success"
      ? `${n.queued} : ${state.created}. ${n.skipped} : ${state.skipped ?? 0}.`
      : state.status === "error"
        ? state.reason === "UNAUTHENTICATED"
          ? n.session
          : state.reason === "MFA_REQUIRED"
            ? n.mfa
            : state.reason === "UNAVAILABLE"
              ? n.unavailable
              : state.reason === "RATE_LIMITED"
                ? n.rate
                : state.reason === "CSV_EMPTY"
                  ? n.csvEmpty
                  : state.reason === "CSV_TOO_LARGE"
                    ? n.csvTooLarge
                    : state.reason === "CSV_TOO_MANY"
                      ? n.csvTooMany
                      : state.reason === "CSV_FORMULA"
                        ? n.csvFormula
                        : state.reason === "VALIDATION"
                          ? c.inviteInvalid
                          : state.reason === "FORBIDDEN"
                            ? c.inviteForbidden
                            : state.reason === "CONFLICT"
                              ? c.inviteConflict
                              : c.inviteFailed
        : "";
  return (
    <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className={state.status === "error" ? "min-h-5 text-sm text-destructive" : "min-h-5 text-sm text-primary"}>
      {value}
    </p>
  );
}

function Hidden({
  locale,
  organizationId,
  franchiseId,
  territoryVersionId,
  ownerUserId,
  idempotencyKey,
  prospectType,
}: {
  locale: Locale;
  organizationId: string | null;
  franchiseId: string;
  territoryVersionId: string;
  ownerUserId: string;
  idempotencyKey: string;
  prospectType: "CLIENT" | "PROVIDER";
}) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
      <input type="hidden" name="franchiseId" value={franchiseId} />
      <input type="hidden" name="territoryVersionId" value={territoryVersionId} />
      <input type="hidden" name="ownerUserId" value={ownerUserId} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <input type="hidden" name="prospectType" value={prospectType} />
    </>
  );
}

export function FranchiseInviteForms({
  locale,
  organizationId,
  franchiseId,
  territoryVersionId,
  ownerUserId,
  keys,
  prospectType = "PROVIDER",
}: {
  locale: Locale;
  organizationId: string | null;
  franchiseId: string;
  territoryVersionId: string;
  ownerUserId: string;
  keys: { invite: string; csv: string };
  prospectType?: "CLIENT" | "PROVIDER";
}) {
  const c = franchiseCopy(locale);
  const prefix = useId();
  const [inviteState, inviteAction, invitePending] = useActionState(inviteFranchiseProvider, idle);
  const [csvState, csvAction, csvPending] = useActionState(importFranchiseProviders, idle);
  const nameLabel = prospectType === "CLIENT" ? c.inviteClientName : c.inviteName;
  const n = networkInvitationCopy(locale);
  const submitLabel = n.submit;
  return (
    <div className="client-stack">
      <section className="client-card" aria-labelledby={`${prefix}-one`}>
        <WorkspaceHeading id={`${prefix}-one`} Icon={MailPlus} title={prospectType === "CLIENT" ? c.inviteClientTitle : c.inviteTitle} detail={n.explanation}>
          <Link className="client-text-link"
          href={`/${locale}/securite/compte?next=${encodeURIComponent(`/${locale}/franchise/${prospectType === "CLIENT" ? "clients" : "fournisseurs"}/inviter${organizationId ? `?organizationId=${organizationId}` : ""}`)}`}
        >
          {n.security}
        </Link>
        </WorkspaceHeading>
      <form action={inviteAction} className="ws-form">
        <Hidden
          locale={locale}
          organizationId={organizationId}
          franchiseId={franchiseId}
          territoryVersionId={territoryVersionId}
          ownerUserId={ownerUserId}
          idempotencyKey={keys.invite}
          prospectType={prospectType}
        />
        <div className="ws-field">
          <label htmlFor={`${prefix}-name`}>{nameLabel}</label>
          <Input id={`${prefix}-name`} name="displayName" required minLength={2} maxLength={200} />
        </div>
        <div className="ws-field">
          <label htmlFor={`${prefix}-email`}>{c.inviteEmail}</label>
          <Input id={`${prefix}-email`} name="contactEmail" type="email" required dir="ltr" />
        </div>
        <div className="ws-field">
          <label htmlFor={`${prefix}-org`}>{c.inviteOrg}</label>
          <Input id={`${prefix}-org`} name="organizationName" maxLength={200} />
        </div>
        <div className="ws-field">
          <label htmlFor={`${prefix}-source`}>{c.inviteSource}</label>
          <select id={`${prefix}-source`} name="sourceCode" defaultValue="INVITE">
            {sources[locale].map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="ws-field">
          <label htmlFor={`${prefix}-followup`}>{c.inviteFollowup}</label>
          <Input id={`${prefix}-followup`} name="nextFollowupAt" type="datetime-local" />
        </div>
        <InvitationOptions locale={locale} prefix={`${prefix}-single`} />
        <div className="ws-field">
          <label htmlFor={`${prefix}-phone`}>{n.phone}</label>
          <Input id={`${prefix}-phone`} name="contactPhone" type="tel" maxLength={40} dir="ltr" />
        </div>
        <div className="ws-form__foot">
          <Button type="submit" disabled={invitePending} className="min-h-11">
            {invitePending ? c.invitePending : submitLabel}
          </Button>
          <Feedback state={inviteState} locale={locale} />
        </div>
      </form>
      </section>
      <WorkspaceDisclosure id={`${prefix}-many`} Icon={ListPlus} tone="peach" title={c.csvLabel} detail={c.csvHelp}>
      <form action={csvAction} className="ws-form">
        <Hidden
          locale={locale}
          organizationId={organizationId}
          franchiseId={franchiseId}
          territoryVersionId={territoryVersionId}
          ownerUserId={ownerUserId}
          idempotencyKey={keys.csv}
          prospectType={prospectType}
        />
        <div className="ws-field ws-form__wide">
          <label htmlFor={`${prefix}-csv`}>{c.csvLabel}</label>
          <Textarea id={`${prefix}-csv`} name="csvText" required rows={5} dir="ltr" className="font-mono" placeholder={c.csvPlaceholder} />
        </div>
        <InvitationOptions locale={locale} prefix={`${prefix}-batch`} />
        <div className="ws-form__foot">
          <Button type="submit" disabled={csvPending} className="min-h-11">
            {csvPending ? c.invitePending : n.csv}
          </Button>
          <Feedback state={csvState} locale={locale} />
        </div>
      </form>
      </WorkspaceDisclosure>
      <NetworkInvitationStatusPanel locale={locale} franchiseId={franchiseId} />
    </div>
  );
}

function InvitationOptions({ locale, prefix }: { locale: Locale; prefix: string }) {
  const n = networkInvitationCopy(locale);
  return (
    <>
      <div className="ws-field">
        <label htmlFor={`${prefix}-language`}>{n.language}</label>
        <select id={`${prefix}-language`} name="invitationLocale" defaultValue={locale}>
          <option value="fr">Français</option>
          <option value="ar">العربية</option>
        </select>
      </div>
      <label className="ws-check ws-form__wide" htmlFor={`${prefix}-permission`}>
        <input id={`${prefix}-permission`} type="checkbox" name="contactPermissionConfirmed" value="yes" required />
        <span>{n.permission}</span>
      </label>
    </>
  );
}
