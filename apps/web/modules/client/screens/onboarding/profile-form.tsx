"use client";

import { useActionState, useId, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Label } from "@/modules/shared/ui/label";
import { Textarea } from "@/modules/shared/ui/textarea";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { saveClientProfile, type ClientProfileDraft, type ProfileActionState } from "./actions";
import { formatVersionMessage, type ClientOnboardingMessages } from "./messages";
import { NativeSelect, NativeSelectOption } from "@/modules/shared/ui/native-select";
import { choiceLabel, choicesWithCurrent, legalFormChoices, representativePowerChoices, representativeTitleChoices, sectorChoices, type ProfileChoice } from "./profile-choices";

/** Required single-choice answer; an older free-text value stays selectable so editing never drops it. */
function ChoiceSelect({ id, name, locale, placeholder, choices, current, invalid, autoComplete }: {
  id: string; name: string; locale: Locale; placeholder: string; choices: readonly ProfileChoice[]; current: string | null | undefined; invalid: boolean; autoComplete?: string;
}) {
  return (
    <NativeSelect id={id} name={name} defaultValue={current?.trim() ?? ""} required aria-invalid={invalid} autoComplete={autoComplete} className="min-h-11">
      <NativeSelectOption value="" disabled>{placeholder}</NativeSelectOption>
      {choicesWithCurrent(choices, current).map((item) => <NativeSelectOption key={item.value} value={item.value}>{choiceLabel(item, locale)}</NativeSelectOption>)}
    </NativeSelect>
  );
}

const initialState: ProfileActionState = { status: "idle" };
const subscribeHydration = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function ClientProfileForm({
  organizationId,
  locale,
  idempotencyKey,
  profile,
  messages,
  saveAction = saveClientProfile,
  expectedProfileVersion,
  iceMissing = false,
}: {
  organizationId: string;
  locale: Locale;
  idempotencyKey: string;
  profile: ClientProfileDraft | null;
  messages: ClientOnboardingMessages;
  saveAction?: typeof saveClientProfile;
  expectedProfileVersion?: number;
  /** The organization was created without an ICE: ask for it here, before the profile. */
  iceMissing?: boolean;
}) {
  const [state, action, pending] = useActionState(saveAction, initialState);
  const hydrated = useSyncExternalStore(subscribeHydration, clientReady, serverReady);
  const prefix = useId();
  const statusId = `${prefix}-status`;
  const invalid = state.status === "error" && (state.reason === "VALIDATION" || state.reason === "ICE_TAKEN");
  // React resets an uncontrolled form once its action ends: re-mount it with what was typed and flag only the wrong fields.
  const submitted = state.status === "error" ? state.values : undefined;
  const badFields = new Set(state.status === "error" ? state.fields ?? [] : []);
  const flagged = (name: string) => invalid && (badFields.size === 0 || badFields.has(name));
  const dv = (name: string, fallback: unknown) => (submitted ? submitted[name] ?? "" : fallback == null ? "" : String(fallback));
  const badLabels = [...badFields].map((name) => (messages.fields as Record<string, string>)[name]).filter(Boolean);
  const error = state.status === "error"
    ? state.reason === "VALIDATION" ? `${messages.profileErrors.validation}${badLabels.length ? ` (${badLabels.join(" · ")})` : ""}`
      : state.reason === "UNAUTHENTICATED" ? messages.profileErrors.unauthenticated
        : state.reason === "ICE_TAKEN" ? messages.profileErrors.iceTaken
        : messages.profileErrors.generic
    : null;

  if (state.status === "success") {
    return (
      <div role="status" aria-live="polite" className="space-y-4 rounded-lg border border-primary/30 bg-primary/5 p-4">
        <p>{formatVersionMessage(messages.saved, state.profileVersion)}</p>
        <Button type="button" variant="outline" className="min-h-11 w-full sm:w-auto" onClick={() => window.location.reload()}>
          {messages.createAnotherVersion}
        </Button>
      </div>
    );
  }

  const fieldId = (name: string) => `${prefix}-${name}`;
  return (
    <form key={state.status === "error" ? state.stamp ?? "error" : "form"} action={action} className="space-y-7" aria-describedby={statusId} noValidate>
      <input type="hidden" name="organizationId" value={organizationId} />
      {expectedProfileVersion !== undefined ? <input type="hidden" name="expectedProfileVersion" value={expectedProfileVersion} /> : null}
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />

      <fieldset disabled={!hydrated} className="space-y-4">
        <legend className="text-base font-semibold">{messages.sections.company}</legend>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Field id={fieldId("legal-form")} label={messages.fields.legalForm}>
            <ChoiceSelect id={fieldId("legal-form")} name="legalForm" locale={locale} placeholder={messages.choosePlaceholder} choices={legalFormChoices} current={dv("legalForm", profile?.legal_form)} invalid={flagged("legalForm")} />
          </Field>
          <Field id={fieldId("incorporation-date")} label={messages.fields.incorporationDate}>
            <Input id={fieldId("incorporation-date")} name="incorporationDate" type="date" defaultValue={dv("incorporationDate", profile?.incorporation_date)} required aria-invalid={flagged("incorporationDate")} className="min-h-11" />
          </Field>
          <Field id={fieldId("sector")} label={messages.fields.sector}>
            <ChoiceSelect id={fieldId("sector")} name="sector" locale={locale} placeholder={messages.choosePlaceholder} choices={sectorChoices} current={dv("sector", profile?.sector)} invalid={flagged("sector")} />
          </Field>
          <Field id={fieldId("employee-count")} label={messages.fields.employeeCount}>
            <Input id={fieldId("employee-count")} name="employeeCount" type="number" inputMode="numeric" min={0} max={100000000} step={1} defaultValue={dv("employeeCount", profile?.employee_count)} required dir="ltr" aria-invalid={flagged("employeeCount")} className="min-h-11 text-start" />
          </Field>
          {iceMissing ? (
            <Field id={fieldId("ice")} label={messages.fields.ice}>
              <Input id={fieldId("ice")} name="ice" defaultValue={dv("ice", null)} required minLength={8} maxLength={40} dir="ltr" spellCheck={false} autoCapitalize="characters" aria-invalid={flagged("ice")} className="min-h-11 text-start uppercase" />
            </Field>
          ) : null}
          <Field id={fieldId("if-number")} label={messages.fields.ifNumber}>
            <Input id={fieldId("if-number")} name="ifNumber" defaultValue={dv("ifNumber", profile?.if_number)} required minLength={3} maxLength={40} dir="ltr" spellCheck={false} aria-invalid={flagged("ifNumber")} className="min-h-11 text-start uppercase" />
          </Field>
          <Field id={fieldId("rc-number")} label={messages.fields.rcNumber}>
            <Input id={fieldId("rc-number")} name="rcNumber" defaultValue={dv("rcNumber", profile?.rc_number)} required minLength={3} maxLength={40} dir="ltr" spellCheck={false} aria-invalid={flagged("rcNumber")} className="min-h-11 text-start uppercase" />
          </Field>
        </div>
        <Field id={fieldId("activity")} label={messages.fields.activity}>
          <Textarea id={fieldId("activity")} name="activity" defaultValue={dv("activity", profile?.activity)} required minLength={2} maxLength={500} rows={4} aria-invalid={flagged("activity")} />
        </Field>
      </fieldset>

      <fieldset disabled={!hydrated} className="space-y-4">
        <legend className="text-base font-semibold">{messages.sections.address}</legend>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Field id={fieldId("registered-city")} label={messages.fields.registeredCity}>
            <Input id={fieldId("registered-city")} name="registeredCity" defaultValue={dv("registeredCity", profile?.registered_city)} required minLength={2} maxLength={120} autoComplete="address-level2" aria-invalid={flagged("registeredCity")} className="min-h-11" />
          </Field>
          <Field id={fieldId("postal-code")} label={messages.fields.postalCode}>
            <Input id={fieldId("postal-code")} name="postalCode" defaultValue={dv("postalCode", profile?.registered_address.postal_code)} maxLength={20} autoComplete="postal-code" dir="ltr" aria-invalid={flagged("postalCode")} className="min-h-11 text-start" />
          </Field>
        </div>
        <Field id={fieldId("address-line1")} label={messages.fields.addressLine1}>
          <Input id={fieldId("address-line1")} name="addressLine1" defaultValue={dv("addressLine1", profile?.registered_address.line1)} required minLength={3} maxLength={300} autoComplete="street-address" aria-invalid={flagged("addressLine1")} className="min-h-11" />
        </Field>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Field id={fieldId("contact-phone")} label={messages.fields.contactPhone}>
            <Input id={fieldId("contact-phone")} name="contactPhone" type="tel" inputMode="tel" defaultValue={dv("contactPhone", profile?.contact.phone)} required minLength={6} maxLength={40} autoComplete="tel" dir="ltr" aria-invalid={flagged("contactPhone")} className="min-h-11 text-start" />
          </Field>
          <Field id={fieldId("contact-email")} label={messages.fields.contactEmail}>
            <Input id={fieldId("contact-email")} name="contactEmail" type="email" inputMode="email" defaultValue={dv("contactEmail", profile?.contact.email)} required maxLength={320} autoComplete="email" dir="ltr" spellCheck={false} aria-invalid={flagged("contactEmail")} className="min-h-11 text-start" />
          </Field>
        </div>
        <Field id={fieldId("website")} label={messages.fields.website}>
          <Input id={fieldId("website")} name="website" type="url" inputMode="url" defaultValue={dv("website", profile?.website)} maxLength={500} autoComplete="url" dir="ltr" spellCheck={false} aria-invalid={flagged("website")} className="min-h-11 text-start" />
        </Field>
      </fieldset>

      <fieldset disabled={!hydrated} className="space-y-4">
        <legend className="text-base font-semibold">{messages.sections.representative}</legend>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Field id={fieldId("representative-first-name")} label={messages.fields.representativeFirstName}>
            <Input id={fieldId("representative-first-name")} name="representativeFirstName" defaultValue={dv("representativeFirstName", profile?.representative.first_name)} required minLength={2} maxLength={120} autoComplete="given-name" aria-invalid={flagged("representativeFirstName")} className="min-h-11" />
          </Field>
          <Field id={fieldId("representative-last-name")} label={messages.fields.representativeLastName}>
            <Input id={fieldId("representative-last-name")} name="representativeLastName" defaultValue={dv("representativeLastName", profile?.representative.last_name)} required minLength={2} maxLength={120} autoComplete="family-name" aria-invalid={flagged("representativeLastName")} className="min-h-11" />
          </Field>
          <Field id={fieldId("representative-title")} label={messages.fields.representativeTitle}>
            <ChoiceSelect id={fieldId("representative-title")} name="representativeTitle" locale={locale} placeholder={messages.choosePlaceholder} choices={representativeTitleChoices} current={dv("representativeTitle", profile?.representative.title)} invalid={flagged("representativeTitle")} autoComplete="organization-title" />
          </Field>
          <Field id={fieldId("representative-phone")} label={messages.fields.representativePhone}>
            <Input id={fieldId("representative-phone")} name="representativePhone" type="tel" inputMode="tel" defaultValue={dv("representativePhone", profile?.representative.phone)} required minLength={6} maxLength={40} autoComplete="tel" dir="ltr" aria-invalid={flagged("representativePhone")} className="min-h-11 text-start" />
          </Field>
        </div>
        <Field id={fieldId("representative-email")} label={messages.fields.representativeEmail}>
          <Input id={fieldId("representative-email")} name="representativeEmail" type="email" inputMode="email" defaultValue={dv("representativeEmail", profile?.representative.email)} required maxLength={320} autoComplete="email" dir="ltr" spellCheck={false} aria-invalid={flagged("representativeEmail")} className="min-h-11 text-start" />
        </Field>
        <Field id={fieldId("representative-power")} label={messages.fields.representativePower}>
          <ChoiceSelect id={fieldId("representative-power")} name="representativePower" locale={locale} placeholder={messages.choosePlaceholder} choices={representativePowerChoices} current={dv("representativePower", profile?.representative.power)} invalid={flagged("representativePower")} />
        </Field>
      </fieldset>

      <fieldset disabled={!hydrated} className="space-y-3">
        <legend className="text-base font-semibold">{messages.sections.declarations}</legend>
        <Consent name="accuracyConfirmed" text={messages.fields.accuracyConfirmed} defaultChecked={submitted ? submitted.accuracyConfirmed === "yes" : profile?.declarations.accuracy_confirmed ?? false} invalid={flagged("accuracyConfirmed")} />
        <Consent name="representationAuthorized" text={messages.fields.representationAuthorized} defaultChecked={submitted ? submitted.representationAuthorized === "yes" : profile?.declarations.representation_authorized ?? false} invalid={flagged("representationAuthorized")} />
      </fieldset>

      <Button type="submit" disabled={pending || !hydrated} className="min-h-11 w-full sm:w-auto">
        {pending ? messages.saving : messages.save}
      </Button>
      <p id={statusId} role={error ? "alert" : "status"} aria-live="polite" className={error ? "min-h-5 text-sm text-destructive" : "min-h-5 text-sm text-primary"}>{error ?? ""}</p>
    </form>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return <div className="min-w-0 space-y-2"><Label htmlFor={id}>{label}</Label>{children}</div>;
}

function Consent({ name, text, defaultChecked, invalid }: { name: string; text: string; defaultChecked: boolean; invalid: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border bg-background p-3 text-sm leading-6 has-[:checked]:border-primary/60 has-[:checked]:bg-primary/5">
      <input name={name} value="yes" type="checkbox" defaultChecked={defaultChecked} required aria-invalid={invalid} className="mt-0.5 size-5 shrink-0 accent-primary" />
      <span>{text}</span>
    </label>
  );
}
