"use client";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";

import Image from "next/image";
import { KeyRound,ShieldCheck } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { actorRoleLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { useRouter } from "next/navigation";
import { useActionState,useId } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Label } from "@/modules/shared/ui/label";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import {
beginTotpEnrollment,
requestPasswordNonce,
setOptionalPassword,
unenrollTotp,
verifyTotpEnrollment,
type AccountSecurityResult,
type EnrollmentState,
type PasswordState,
type UnenrollState,
} from "./actions";
import type { AccountSecurityMessages } from "./messages";

const enrollmentInitial: EnrollmentState = { status: "idle" };
const passwordInitial: PasswordState = { status: "idle" };
const unenrollInitial: UnenrollState = { status: "idle" };

function errorMessage(reason: string, messages: AccountSecurityMessages) {
  if (reason === "VALIDATION") return messages.errors.validation;
  if (reason === "UNAUTHENTICATED") return messages.errors.unauthenticated;
  if (reason === "FACTOR_LIMIT") return messages.errors.alreadyEnrolled;
  if (reason === "AUDIT_PENDING") return messages.errors.auditPending;
  if (reason === "AAL2_REQUIRED") return messages.errors.aal2Required;
  if (reason === "MFA_REQUIRED") return messages.errors.mfaRequired;
  if (reason === "PASSWORD_FORBIDDEN") return messages.passwordForbidden;
  return messages.errors.unavailable;
}

function FactorRemoval({ factorId, locale, messages }: { factorId: string; locale: Locale; messages: AccountSecurityMessages }) {
  const [state, action, pending] = useActionState(unenrollTotp, unenrollInitial);
  const confirmId = useId();
  const statusId = useId();
  const error = state.status === "error" ? errorMessage(state.reason, messages) : null;
  return (
    <form action={action} className="space-y-3" aria-describedby={statusId}>
      <input type="hidden" name="factorId" value={factorId} />
      <input type="hidden" name="locale" value={locale} />
      <label htmlFor={confirmId} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm">
        <input id={confirmId} name="confirmed" value="yes" type="checkbox" required className="mt-0.5 size-5 accent-primary" />
        <span>{messages.confirmRemoval}</span>
      </label>
      <Button type="submit" variant="destructive" className="justify-self-start" disabled={pending}>
        {pending ? messages.removingFactor : messages.removeFactor}
      </Button>
      <p id={statusId} role={error ? "alert" : "status"} aria-live="polite" className={error ? "text-sm text-destructive" : "text-sm text-primary"}>
        {error ?? (state.status === "success" ? messages.factorRemoved : "")}
      </p>
    </form>
  );
}

export function AccountSecurityPanel({
  locale,
  security,
  messages,
  nextPath,
}: {
  nextPath?: string | undefined;
  locale: Locale;
  security: Extract<AccountSecurityResult, { status: "success" }>;
  messages: AccountSecurityMessages;
}) {
  const router = useRouter();
  const [enrollment, beginAction, beginning] = useActionState(beginTotpEnrollment, enrollmentInitial);
  const [verification, verifyAction, verifying] = useActionState(async (previous: EnrollmentState, form: FormData) => {
    const result = await verifyTotpEnrollment(previous, form);
    if (result.status === "success") {
      if (result.nextPath) router.replace(result.nextPath);
      router.refresh();
    }
    return result;
  }, enrollmentInitial);
  const [nonce, nonceAction, requestingNonce] = useActionState(requestPasswordNonce, passwordInitial);
  const [password, passwordAction, savingPassword] = useActionState(setOptionalPassword, passwordInitial);
  const verified = security.factors.filter((factor) => factor.status === "verified");
  const enrollmentStatusId = useId();
  const passwordStatusId = useId();
  const enrollmentError = enrollment.status === "error" ? errorMessage(enrollment.reason, messages) : null;
  const verificationError = verification.status === "error" ? errorMessage(verification.reason, messages) : null;
  const passwordError = password.status === "error" ? errorMessage(password.reason, messages) : null;

  return (
    <div className="client-stack">
      <section className="client-card" aria-labelledby="mfa-title">
        <WorkspaceHeading id="mfa-title" Icon={ShieldCheck} tone={verified.length ? "mint" : "coral"} title={messages.mfaTitle} detail={security.mfaRequired ? messages.policyRequired : messages.policyOptional} />
        {security.requirementSatisfied ? null : <p role="alert" className="client-access-note">{messages.policyUnsatisfied}</p>}
        {security.factors.length ? (
          <ul className="ws-cards" aria-label={messages.existingFactors}>
            {security.factors.map((factor) => (
              <li key={factor.id}>
                <div className="ws-cards__head"><h3>{factor.friendlyName}</h3><span className="client-status-chip" data-tone={factor.status === "verified" ? "mint" : "peach"}>{factor.status === "verified" ? messages.verified : messages.unverified}</span></div>
                <p>{messages.createdAt} {formatDateTimeCasablanca(factor.createdAt, locale)}</p>
                {factor.status === "verified" && security.currentAal !== "aal2" ? <FactorChallenge factorId={factor.id} locale={locale} messages={messages} nextPath={nextPath} /> : null}
                <details className="ws-more"><summary>{messages.removeTitle}</summary><FactorRemoval factorId={factor.id} locale={locale} messages={messages} /></details>
              </li>
            ))}
          </ul>
        ) : <p>{messages.noFactors}</p>}
        <form action={beginAction}><Button type="submit" variant={verified.length ? "outline" : "default"} disabled={beginning}>{beginning ? messages.startingMfa : messages.startMfa}</Button></form>
        {enrollmentError ? <p role="alert" className="client-access-note">{enrollmentError}</p> : null}
        {enrollment.status === "enrollment" && verification.status !== "success" ? (
            <div className="ws-panel md:grid-cols-[220px_1fr]">
              <div>
                <p className="mb-3 text-sm font-medium">{messages.scanQr}</p>
                <Image src={enrollment.qrCode} alt="QR TOTP" width={220} height={220} unoptimized className="rounded-lg bg-white p-2" />
              </div>
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium">{messages.manualSecret}</p>
                  <code dir="ltr" className="mt-2 block break-all rounded bg-background p-3 text-sm">
                    {enrollment.secret}
                  </code>
                  <p className="mt-2 text-xs text-muted-foreground">{messages.secretWarning}</p>
                </div>
                <form action={verifyAction} className="space-y-3" aria-describedby={enrollmentStatusId}>
                  <input type="hidden" name="next" value={nextPath ?? ""} />
                  <input type="hidden" name="factorId" value={enrollment.factorId} />
                  <input type="hidden" name="locale" value={locale} />
                  <Label htmlFor="totp-code">{messages.totpCode}</Label>
                  <Input id="totp-code" name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required dir="ltr" className="min-h-11" />
                  <Button type="submit" className="justify-self-start" disabled={verifying}>
                    {verifying ? messages.verifyingMfa : messages.verifyMfa}
                  </Button>
                  <p id={enrollmentStatusId} role={verificationError ? "alert" : "status"} aria-live="polite" className={verificationError ? "text-sm text-destructive" : "text-sm text-primary"}>
                    {verificationError ?? ""}
                  </p>
                </form>
              </div>
            </div>
          ) : null}
        {verification.status === "success" ? <p role="status" className="client-access-note">{messages.mfaVerified}</p> : null}
        {security.matchedRoleCodes.length ? <p className="client-access-note">{messages.matchedRoles} : {security.matchedRoleCodes.map((role) => actorRoleLabel(role, locale)).join(" · ")}</p> : null}
      </section>
      <WorkspaceDisclosure Icon={KeyRound} tone="peach" title={messages.passwordTitle} detail={security.passwordAllowed ? messages.passwordDescription : messages.passwordForbidden}>
        {security.passwordAllowed ? (
          <>
            <form action={nonceAction}>
                <Button type="submit" variant="outline" className="justify-self-start" disabled={requestingNonce}>
                  {requestingNonce ? messages.requestingNonce : messages.requestNonce}
                </Button>
              </form>
            {nonce.status === "nonce_sent" ? <p role="status" className="client-access-note">{messages.nonceSent}</p> : null}
            <form action={passwordAction} className="ws-form" aria-describedby={passwordStatusId}>
                <div className="ws-field">
                  <Label htmlFor="password-nonce">{messages.nonce}</Label>
                  <Input id="password-nonce" name="nonce" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required dir="ltr" />
                </div>
                <div className="ws-field">
                  <Label htmlFor="new-password">{messages.password}</Label>
                  <Input id="new-password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={72} />
                  <small>{messages.passwordHint}</small>
                </div>
                <div className="ws-field">
                  <Label htmlFor="password-confirmation">{messages.confirmation}</Label>
                  <Input id="password-confirmation" name="confirmation" type="password" autoComplete="new-password" required minLength={12} maxLength={72} />
                </div>
                <Button type="submit" className="justify-self-start" disabled={savingPassword || nonce.status !== "nonce_sent"}>
                  {savingPassword ? messages.savingPassword : messages.savePassword}
                </Button>
                <p id={passwordStatusId} role={passwordError ? "alert" : "status"} aria-live="polite" className="ws-form__wide">
                  {passwordError ?? (password.status === "success" ? messages.passwordSaved : "")}
                </p>
              </form>
          </>
        ) : <p>{messages.passwordForbidden}</p>}
      </WorkspaceDisclosure>
    </div>
  );
}

function FactorChallenge({ factorId, locale, messages, nextPath }: { factorId: string; locale: Locale; messages: AccountSecurityMessages; nextPath?: string | undefined }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(async (previous: EnrollmentState, form: FormData) => {
    const result = await verifyTotpEnrollment(previous, form);
    if (result.status === "success") {
      if (result.nextPath) router.replace(result.nextPath);
      router.refresh();
    }
    return result;
  }, enrollmentInitial);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="factorId" value={factorId} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={nextPath ?? ""} />
      <label htmlFor={`challenge-${factorId}`}>{messages.totpCode}</label>
      <Input id={`challenge-${factorId}`} name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required dir="ltr" className="min-h-11" />
      <Button disabled={pending}>{pending ? messages.verifyingMfa : messages.verifyMfa}</Button>
      {state.status === "error" ? <p role="alert">{errorMessage(state.reason, messages)}</p> : state.status === "success" ? <p role="status">{messages.mfaVerified}</p> : null}
    </form>
  );
}
