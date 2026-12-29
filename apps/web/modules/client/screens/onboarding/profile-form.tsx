"use client";

import { useActionState, useId, useSyncExternalStore, type ReactNode } from "react";
import { useWizard, WizardActions, WizardProgress } from "@/modules/shared/ui/wizard";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Label } from "@/modules/shared/ui/label";
import { Textarea } from "@/modules/shared/ui/textarea";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { saveClientProfile, type ClientProfileDraft, type ProfileActionState } from "./actions";
import { formatVersionMessage, type ClientOnboardingMessages } from "./messages";
import { NativeSelect, NativeSelectOption } from "@/modules/shared/ui/native-select";
import { certificationCodes, domainIds, domainsFromLibraryCodes, minorToMad, revenueBands } from "./profile-details";
import { moroccoRegions } from "@/modules/shared/lib/geo/morocco-regions";
import { getDiagnosticDomainCopy } from "@/modules/public/data/journey/diagnostic-domain-copy";
import { choiceLabel, choicesWithCurrent, legalFormChoices, representativePowerChoices, representativeTitleChoices, sectorChoices, type ProfileChoice } from "./profile-choices";

/** Required single-choice answer; an older free-text value stays selectable so editing never drops it. */
function ChoiceSelect({ id, name, locale, placeholder, choices, current, invalid, autoComplete, describedBy }: {
  id: string; name: string; locale: Locale; placeholder: string; choices: readonly ProfileChoice[]; current: string | null | undefined; invalid: boolean; autoComplete?: string; describedBy?: string;
}) {
  return (
    <NativeSelect id={id} name={name} defaultValue={current?.trim() ?? ""} required aria-invalid={invalid} aria-describedby={describedBy} autoComplete={autoComplete} className="min-h-11">
      <NativeSelectOption value="" disabled>{placeholder}</NativeSelectOption>
      {choicesWithCurrent(choices, current).map((item) => <NativeSelectOption key={item.value} value={item.value}>{choiceLabel(item, locale)}</NativeSelectOption>)}
    </NativeSelect>
  );
}

const initialState: ProfileActionState = { status: "idle" };

/** Wizard step (0-based) that holds each form field, to open the right step when a field is refused. */
const stepOfField: Record<string, number> = {
  legalForm: 0, incorporationDate: 0, sector: 0, employeeCount: 0, ifNumber: 0, rcNumber: 0, activity: 0,
  registeredCity: 1, postalCode: 1, addressLine1: 1, contactPhone: 1, contactEmail: 1, website: 1,
  representativeFirstName: 2, representativeLastName: 2, representativeTitle: 2, representativePhone: 2, representativeEmail: 2, representativePower: 2,
  capitalAmount: 3, revenueBand: 3, siteCount: 3, interventionRegions: 3, certifications: 3, insuranceCivilLiability: 3, domains: 3,
  accuracyConfirmed: 4, representationAuthorized: 4,
};
const lastStep = 4;

function CheckGroup({ name, legend, hint, options, selected, invalid }: {
  name: string; legend: string; hint: string; options: readonly { value: string; label: string; description?: string }[]; selected: ReadonlySet<string>; invalid: boolean;
}) {
  const hintId = `${name}-group-hint`;
  return (
    <fieldset className="min-w-0 space-y-2" aria-describedby={hintId} aria-invalid={invalid}>
      <legend className="text-sm font-medium">{legend}</legend>
      <p id={hintId} className="text-xs leading-5 text-muted-foreground">{hint}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label key={option.value} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border bg-background p-3 text-sm has-[:checked]:border-primary/60 has-[:checked]:bg-primary/5">
            <input type="checkbox" name={name} value={option.value} defaultChecked={selected.has(option.value)} className="mt-0.5 size-5 shrink-0 accent-primary" />
            <span>{option.label}{option.description ? <span className="mt-0.5 block text-xs text-muted-foreground">{option.description}</span> : null}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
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
  const invalid = state.status === "error" && state.reason === "VALIDATION";
  // React resets an uncontrolled form once its action ends: re-mount it with what was typed and flag only the wrong fields.
  const submitted = state.status === "error" ? state.values : undefined;
  const badFields = new Set(state.status === "error" ? state.fields ?? [] : []);
  const flagged = (name: string) => invalid && (badFields.size === 0 || badFields.has(name));
  const errorStep = badFields.size > 0 ? Math.min(...[...badFields].map((name) => stepOfField[name] ?? lastStep)) : null;
  const { step, goTo } = useWizard(lastStep + 1, { key: state.status === "error" ? state.stamp ?? null : null, step: errorStep });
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

      <WizardProgress labels={messages.wizard} titles={messages.steps} step={step} onSelect={goTo} />

      <fieldset hidden={step !== 0} disabled={!hydrated} className="space-y-4">
        <legend className="text-base font-semibold">{messages.sections.company}</legend>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Field id={fieldId("legal-form")} label={messages.fields.legalForm} hint={messages.hints.legalForm}>
            <ChoiceSelect describedBy={`${fieldId("legal-form")}-hint`} id={fieldId("legal-form")} name="legalForm" locale={locale} placeholder={messages.choosePlaceholder} choices={legalFormChoices} current={dv("legalForm", profile?.legal_form)} invalid={flagged("legalForm")} />
          </Field>
          <Field id={fieldId("incorporation-date")} label={messages.fields.incorporationDate} hint={messages.hints.incorporationDate}>
            <Input aria-describedby={`${fieldId("incorporation-date")}-hint`} id={fieldId("incorporation-date")} name="incorporationDate" type="date" defaultValue={dv("incorporationDate", profile?.incorporation_date)} required aria-invalid={flagged("incorporationDate")} className="min-h-11" />
          </Field>
          <Field id={fieldId("sector")} label={messages.fields.sector} hint={messages.hints.sector}>
            <ChoiceSelect describedBy={`${fieldId("sector")}-hint`} id={fieldId("sector")} name="sector" locale={locale} placeholder={messages.choosePlaceholder} choices={sectorChoices} current={dv("sector", profile?.sector)} invalid={flagged("sector")} />
          </Field>
          <Field id={fieldId("employee-count")} label={messages.fields.employeeCount} hint={messages.hints.employeeCount}>
            <Input aria-describedby={`${fieldId("employee-count")}-hint`} id={fieldId("employee-count")} name="employeeCount" placeholder={messages.examples.employeeCount} type="number" inputMode="numeric" min={0} max={100000000} step={1} defaultValue={dv("employeeCount", profile?.employee_count)} required dir="ltr" aria-invalid={flagged("employeeCount")} className="min-h-11 text-start" />
          </Field>
          {iceMissing ? (
            <Field id={fieldId("ice")} label={messages.fields.ice} hint={messages.hints.ice}>
              <Input aria-describedby={`${fieldId("ice")}-hint`} placeholder={messages.examples.ice} id={fieldId("ice")} name="ice" defaultValue={dv("ice", null)} required minLength={8} maxLength={40} dir="ltr" spellCheck={false} autoCapitalize="characters" aria-invalid={invalid} className="min-h-11 text-start uppercase" />
            </Field>
          ) : null}
          <Field id={fieldId("if-number")} label={messages.fields.ifNumber} hint={messages.hints.ifNumber}>
            <Input aria-describedby={`${fieldId("if-number")}-hint`} id={fieldId("if-number")} name="ifNumber" placeholder={messages.examples.ifNumber} defaultValue={dv("ifNumber", profile?.if_number)} required minLength={3} maxLength={40} dir="ltr" spellCheck={false} aria-invalid={flagged("ifNumber")} className="min-h-11 text-start uppercase" />
          </Field>
          <Field id={fieldId("rc-number")} label={messages.fields.rcNumber} hint={messages.hints.rcNumber}>
            <Input aria-describedby={`${fieldId("rc-number")}-hint`} id={fieldId("rc-number")} name="rcNumber" placeholder={messages.examples.rcNumber} defaultValue={dv("rcNumber", profile?.rc_number)} required minLength={3} maxLength={40} dir="ltr" spellCheck={false} aria-invalid={flagged("rcNumber")} className="min-h-11 text-start uppercase" />
          </Field>
        </div>
        <Field id={fieldId("activity")} label={messages.fields.activity} hint={messages.hints.activity}>
          <Textarea aria-describedby={`${fieldId("activity")}-hint`} id={fieldId("activity")} name="activity" placeholder={messages.examples.activity} defaultValue={dv("activity", profile?.activity)} required minLength={2} maxLength={500} rows={4} aria-invalid={flagged("activity")} />
        </Field>
      </fieldset>

      <fieldset hidden={step !== 1} disabled={!hydrated} className="space-y-4">
        <legend className="text-base font-semibold">{messages.sections.address}</legend>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Field id={fieldId("registered-city")} label={messages.fields.registeredCity} hint={messages.hints.registeredCity}>
            <Input aria-describedby={`${fieldId("registered-city")}-hint`} id={fieldId("registered-city")} name="registeredCity" placeholder={messages.examples.registeredCity} defaultValue={dv("registeredCity", profile?.registered_city)} required minLength={2} maxLength={120} autoComplete="address-level2" aria-invalid={flagged("registeredCity")} className="min-h-11" />
          </Field>
          <Field id={fieldId("postal-code")} label={messages.fields.postalCode} hint={messages.hints.postalCode}>
            <Input aria-describedby={`${fieldId("postal-code")}-hint`} id={fieldId("postal-code")} name="postalCode" placeholder={messages.examples.postalCode} defaultValue={dv("postalCode", profile?.registered_address.postal_code)} maxLength={20} autoComplete="postal-code" dir="ltr" aria-invalid={flagged("postalCode")} className="min-h-11 text-start" />
          </Field>
        </div>
        <Field id={fieldId("address-line1")} label={messages.fields.addressLine1} hint={messages.hints.addressLine1}>
          <Input aria-describedby={`${fieldId("address-line1")}-hint`} id={fieldId("address-line1")} name="addressLine1" placeholder={messages.examples.addressLine1} defaultValue={dv("addressLine1", profile?.registered_address.line1)} required minLength={3} maxLength={300} autoComplete="street-address" aria-invalid={flagged("addressLine1")} className="min-h-11" />
        </Field>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Field id={fieldId("contact-phone")} label={messages.fields.contactPhone} hint={messages.hints.contactPhone}>
            <Input aria-describedby={`${fieldId("contact-phone")}-hint`} id={fieldId("contact-phone")} name="contactPhone" placeholder={messages.examples.contactPhone} type="tel" inputMode="tel" defaultValue={dv("contactPhone", profile?.contact.phone)} required minLength={6} maxLength={40} autoComplete="tel" dir="ltr" aria-invalid={flagged("contactPhone")} className="min-h-11 text-start" />
          </Field>
          <Field id={fieldId("contact-email")} label={messages.fields.contactEmail} hint={messages.hints.contactEmail}>
            <Input aria-describedby={`${fieldId("contact-email")}-hint`} id={fieldId("contact-email")} name="contactEmail" placeholder={messages.examples.contactEmail} type="email" inputMode="email" defaultValue={dv("contactEmail", profile?.contact.email)} required maxLength={320} autoComplete="email" dir="ltr" spellCheck={false} aria-invalid={flagged("contactEmail")} className="min-h-11 text-start" />
          </Field>
        </div>
        <Field id={fieldId("website")} label={messages.fields.website} hint={messages.hints.website}>
          <Input aria-describedby={`${fieldId("website")}-hint`} id={fieldId("website")} name="website" placeholder={messages.examples.website} type="url" inputMode="url" defaultValue={dv("website", profile?.website)} maxLength={500} autoComplete="url" dir="ltr" spellCheck={false} aria-invalid={flagged("website")} className="min-h-11 text-start" />
        </Field>
      </fieldset>

      <fieldset hidden={step !== 2} disabled={!hydrated} className="space-y-4">
        <legend className="text-base font-semibold">{messages.sections.representative}</legend>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Field id={fieldId("representative-first-name")} label={messages.fields.representativeFirstName} hint={messages.hints.representativeFirstName}>
            <Input aria-describedby={`${fieldId("representative-first-name")}-hint`} id={fieldId("representative-first-name")} name="representativeFirstName" placeholder={messages.examples.representativeFirstName} defaultValue={dv("representativeFirstName", profile?.representative.first_name)} required minLength={2} maxLength={120} autoComplete="given-name" aria-invalid={flagged("representativeFirstName")} className="min-h-11" />
          </Field>
          <Field id={fieldId("representative-last-name")} label={messages.fields.representativeLastName} hint={messages.hints.representativeLastName}>
            <Input aria-describedby={`${fieldId("representative-last-name")}-hint`} id={fieldId("representative-last-name")} name="representativeLastName" placeholder={messages.examples.representativeLastName} defaultValue={dv("representativeLastName", profile?.representative.last_name)} required minLength={2} maxLength={120} autoComplete="family-name" aria-invalid={flagged("representativeLastName")} className="min-h-11" />
          </Field>
          <Field id={fieldId("representative-title")} label={messages.fields.representativeTitle} hint={messages.hints.representativeTitle}>
            <ChoiceSelect describedBy={`${fieldId("representative-title")}-hint`} id={fieldId("representative-title")} name="representativeTitle" locale={locale} placeholder={messages.choosePlaceholder} choices={representativeTitleChoices} current={dv("representativeTitle", profile?.representative.title)} invalid={flagged("representativeTitle")} autoComplete="organization-title" />
          </Field>
          <Field id={fieldId("representative-phone")} label={messages.fields.representativePhone} hint={messages.hints.representativePhone}>
            <Input aria-describedby={`${fieldId("representative-phone")}-hint`} id={fieldId("representative-phone")} name="representativePhone" placeholder={messages.examples.representativePhone} type="tel" inputMode="tel" defaultValue={dv("representativePhone", profile?.representative.phone)} required minLength={6} maxLength={40} autoComplete="tel" dir="ltr" aria-invalid={flagged("representativePhone")} className="min-h-11 text-start" />
          </Field>
        </div>
        <Field id={fieldId("representative-email")} label={messages.fields.representativeEmail} hint={messages.hints.representativeEmail}>
          <Input aria-describedby={`${fieldId("representative-email")}-hint`} id={fieldId("representative-email")} name="representativeEmail" placeholder={messages.examples.representativeEmail} type="email" inputMode="email" defaultValue={dv("representativeEmail", profile?.representative.email)} required maxLength={320} autoComplete="email" dir="ltr" spellCheck={false} aria-invalid={flagged("representativeEmail")} className="min-h-11 text-start" />
        </Field>
        <Field id={fieldId("representative-power")} label={messages.fields.representativePower} hint={messages.hints.representativePower}>
          <ChoiceSelect describedBy={`${fieldId("representative-power")}-hint`} id={fieldId("representative-power")} name="representativePower" locale={locale} placeholder={messages.choosePlaceholder} choices={representativePowerChoices} current={dv("representativePower", profile?.representative.power)} invalid={flagged("representativePower")} />
        </Field>
      </fieldset>

      <fieldset hidden={step !== 3} disabled={!hydrated} className="space-y-5">
        <legend className="text-base font-semibold">{messages.sections.details}</legend>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <Field id={fieldId("capital-amount")} label={messages.fields.capitalAmount} hint={messages.hints.capitalAmount}>
            <Input aria-describedby={`${fieldId("capital-amount")}-hint`} id={fieldId("capital-amount")} name="capitalAmount" placeholder={messages.examples.capitalAmount} inputMode="decimal" defaultValue={dv("capitalAmount", minorToMad(profile?.company_details?.capital_amount_minor))} maxLength={20} dir="ltr" aria-invalid={flagged("capitalAmount")} className="min-h-11 text-start" />
          </Field>
          <Field id={fieldId("site-count")} label={messages.fields.siteCount} hint={messages.hints.siteCount}>
            <Input aria-describedby={`${fieldId("site-count")}-hint`} id={fieldId("site-count")} name="siteCount" placeholder={messages.examples.siteCount} type="number" inputMode="numeric" min={1} max={100000} step={1} defaultValue={dv("siteCount", profile?.company_details?.site_count)} dir="ltr" aria-invalid={flagged("siteCount")} className="min-h-11 text-start" />
          </Field>
          <Field id={fieldId("revenue-band")} label={messages.fields.revenueBand} hint={messages.hints.revenueBand}>
            <NativeSelect id={fieldId("revenue-band")} name="revenueBand" defaultValue={dv("revenueBand", profile?.company_details?.revenue_band)} aria-describedby={`${fieldId("revenue-band")}-hint`} aria-invalid={flagged("revenueBand")} className="min-h-11">
              <NativeSelectOption value="">{messages.choosePlaceholder}</NativeSelectOption>
              {revenueBands.map((band) => <NativeSelectOption key={band} value={band}>{messages.choices.revenueBands[band]}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
          <Field id={fieldId("insurance")} label={messages.fields.insuranceCivilLiability} hint={messages.hints.insuranceCivilLiability}>
            <NativeSelect id={fieldId("insurance")} name="insuranceCivilLiability" defaultValue={dv("insuranceCivilLiability", profile?.company_details?.insurance_civil_liability === undefined ? "" : profile.company_details.insurance_civil_liability ? "yes" : "no")} aria-describedby={`${fieldId("insurance")}-hint`} aria-invalid={flagged("insuranceCivilLiability")} className="min-h-11">
              <NativeSelectOption value="">{messages.choosePlaceholder}</NativeSelectOption>
              <NativeSelectOption value="yes">{messages.choices.insurance.yes}</NativeSelectOption>
              <NativeSelectOption value="no">{messages.choices.insurance.no}</NativeSelectOption>
            </NativeSelect>
          </Field>
        </div>
        <CheckGroup
          name="domains" legend={messages.fields.domains} hint={messages.hints.domains} invalid={flagged("domains")}
          selected={new Set(submitted ? (submitted.domains ?? "").split(",").filter(Boolean) : domainsFromLibraryCodes(profile?.library_codes))}
          options={domainIds.map((id) => ({ value: id, label: getDiagnosticDomainCopy(locale).domains[id][0], description: getDiagnosticDomainCopy(locale).domains[id][1] }))}
        />
        <CheckGroup
          name="interventionRegions" legend={messages.fields.interventionRegions} hint={messages.hints.interventionRegions} invalid={flagged("interventionRegions")}
          selected={new Set(submitted ? (submitted.interventionRegions ?? "").split(",").filter(Boolean) : profile?.company_details?.intervention_regions ?? [])}
          options={moroccoRegions.map((region) => ({ value: region.code, label: locale === "ar" ? region.nameAr : region.nameFr }))}
        />
        <CheckGroup
          name="certifications" legend={messages.fields.certifications} hint={messages.hints.certifications} invalid={flagged("certifications")}
          selected={new Set(submitted ? (submitted.certifications ?? "").split(",").filter(Boolean) : profile?.company_details?.certifications ?? [])}
          options={certificationCodes.map((code) => ({ value: code, label: messages.choices.certifications[code] }))}
        />
      </fieldset>

      <fieldset hidden={step !== 4} disabled={!hydrated} className="space-y-3">
        <legend className="text-base font-semibold">{messages.sections.declarations}</legend>
        <Consent name="accuracyConfirmed" text={messages.fields.accuracyConfirmed} hint={messages.hints.accuracyConfirmed} defaultChecked={submitted ? submitted.accuracyConfirmed === "yes" : profile?.declarations.accuracy_confirmed ?? false} invalid={flagged("accuracyConfirmed")} />
        <Consent name="representationAuthorized" text={messages.fields.representationAuthorized} hint={messages.hints.representationAuthorized} defaultChecked={submitted ? submitted.representationAuthorized === "yes" : profile?.declarations.representation_authorized ?? false} invalid={flagged("representationAuthorized")} />
      </fieldset>

      <WizardActions labels={messages.wizard} step={step} total={lastStep + 1} onGo={goTo}>
        <Button type="submit" disabled={pending || !hydrated} className="min-h-11 w-full sm:w-auto">
          {pending ? messages.saving : messages.save}
        </Button>
      </WizardActions>
      <p id={statusId} role={error ? "alert" : "status"} aria-live="polite" className={error ? "min-h-5 text-sm text-destructive" : "min-h-5 text-sm text-primary"}>{error ?? ""}</p>
    </form>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {hint ? <p id={`${id}-hint`} className="text-xs leading-5 text-muted-foreground">{hint}</p> : null}
      {children}
    </div>
  );
}

function Consent({ name, text, hint, defaultChecked, invalid }: { name: string; text: string; hint: string; defaultChecked: boolean; invalid: boolean }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border bg-background p-3 text-sm leading-6 has-[:checked]:border-primary/60 has-[:checked]:bg-primary/5">
      <input name={name} value="yes" type="checkbox" defaultChecked={defaultChecked} required aria-invalid={invalid} className="mt-0.5 size-5 shrink-0 accent-primary" />
      <span>{text}<span className="mt-1 block text-xs text-muted-foreground">{hint}</span></span>
    </label>
  );
}
