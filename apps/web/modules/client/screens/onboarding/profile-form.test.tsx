import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("./actions", () => ({ saveClientProfile: vi.fn() }));
import { ClientProfileForm } from "./profile-form";
import { getClientOnboardingMessages } from "./messages";

it.each(["fr", "ar"] as const)("%s prevents edits before hydration can preserve the profile input", locale => {
  const html = renderToStaticMarkup(<ClientProfileForm organizationId="11111111-1111-4111-8111-111111111111" locale={locale} idempotencyKey="profile-test" profile={null} messages={getClientOnboardingMessages(locale)} />);
  // Step sections are the fieldsets that are not checkbox groups (those nest inside a disabled step).
  const fieldsets = (html.match(/<fieldset\b[^>]*>/gu) ?? []).filter(tag => !tag.includes("aria-describedby"));
  expect(fieldsets.length).toBeGreaterThan(0);
  expect(fieldsets.every(tag => tag.includes('disabled=""'))).toBe(true);
  // Saving is only offered on the last step, and never as an enabled button before hydration.
  expect(html).not.toMatch(/<button(?![^>]*disabled)[^>]*type="submit"/u);
});

it.each(["fr", "ar"] as const)("%s offers answer lists for legal form, sector, function and power, and keeps an older free-text value", locale => {
  const profile = {
    legal_form: "Ancienne forme libre", sector: "Digital", activity: "x", employee_count: 3, if_number: "1", rc_number: "1", registered_city: "Rabat", website: null,
    incorporation_date: "2020-01-01", registered_address: { line1: "1 rue", postal_code: "10000" }, contact: { phone: "0600000000", email: "a@b.test" },
    representative: { first_name: "A", last_name: "B", title: "Gérant", phone: "0600000000", email: "a@b.test", power: "Procuration signée" },
    declarations: { accuracy_confirmed: false, representation_authorized: false },
  } as never;
  const html = renderToStaticMarkup(<ClientProfileForm organizationId="11111111-1111-4111-8111-111111111111" locale={locale} idempotencyKey="profile-test" profile={profile} messages={getClientOnboardingMessages(locale)} />);
  for (const name of ["legalForm", "sector", "representativeTitle", "representativePower"]) expect(html).toMatch(new RegExp(`<select[^>]*name="${name}"`, "u"));
  expect(html).toContain('value="Ancienne forme libre"');
  expect(html).toContain('value="Digital"');
  expect(html).toContain('value="SARL"');
  expect(html).not.toMatch(/<input[^>]*name="(legalForm|sector|representativeTitle)"/u);
});

it.each(["fr", "ar"] as const)("%s shows the requirement under every field and an example in the free-text boxes", locale => {
  const messages = getClientOnboardingMessages(locale);
  const html = renderToStaticMarkup(<ClientProfileForm organizationId="11111111-1111-4111-8111-111111111111" locale={locale} idempotencyKey="profile-test" profile={null} iceMissing messages={messages} />);
  for (const hint of Object.values(messages.hints)) expect(html).toContain(hint.replace(/'/g, "&#x27;"));
  expect(Object.keys(messages.hints).sort()).toEqual(Object.keys(messages.fields).sort());
  expect((html.match(/placeholder="/g) ?? []).length).toBeGreaterThanOrEqual(14);
  expect((html.match(/aria-describedby="[^"]*-hint"/g) ?? []).length).toBeGreaterThanOrEqual(19);
});

it.each(["fr", "ar"] as const)("%s is a 5-step form that shows one step at a time and prefills the company details", locale => {
  const messages = getClientOnboardingMessages(locale);
  const profile = {
    legal_form: "SARL", sector: "Digital", activity: "x", employee_count: 3, if_number: "1", rc_number: "1", registered_city: "Rabat", website: null,
    incorporation_date: "2020-01-01", registered_address: { line1: "1 rue", postal_code: "10000" }, contact: { phone: "0600000000", email: "a@b.test" },
    representative: { first_name: "A", last_name: "B", title: "Gérant", phone: "0600000000", email: "a@b.test", power: "Procuration signée" },
    declarations: { accuracy_confirmed: false, representation_authorized: false },
    library_codes: ["ACC"], company_details: { capital_amount_minor: 1250050, revenue_band: "FROM_2M_TO_10M", site_count: 3, intervention_regions: ["ORIENTAL"], certifications: ["ISO_9001"], insurance_civil_liability: false },
  } as never;
  const html = renderToStaticMarkup(<ClientProfileForm organizationId="11111111-1111-4111-8111-111111111111" locale={locale} idempotencyKey="profile-test" profile={profile} messages={messages} />);
  expect(messages.steps).toHaveLength(5);
  expect((html.match(/<nav\b[\s\S]*?<\/nav>/u)?.[0].match(/<button\b/gu) ?? []).length).toBe(5);
  // Steps 2 to 5 are hidden at first, but stay in the form so one save sends everything.
  expect((html.match(/<fieldset[^>]*\shidden=""/gu) ?? []).length).toBe(4);
  expect(html).toContain('name="capitalAmount"');
  expect(html).toContain('value="12500.50"');
  for (const [name, value] of [["domains", "finance"], ["interventionRegions", "ORIENTAL"], ["certifications", "ISO_9001"]]) {
    expect(html).toMatch(new RegExp(`<input[^>]*name="${name}"[^>]*checked=""[^>]*value="${value}"`, "u"));
  }
  expect(html).toMatch(/<option[^>]*value="no"[^>]*selected=""|<option[^>]*selected=""[^>]*value="no"/u);
});

it.each(["fr", "ar"] as const)("%s offers answer lists for legal form, sector, function and power, and keeps an older free-text value", locale => {
  const profile = {
    legal_form: "Ancienne forme libre", sector: "Digital", activity: "x", employee_count: 3, if_number: "1", rc_number: "1", registered_city: "Rabat", website: null,
    incorporation_date: "2020-01-01", registered_address: { line1: "1 rue", postal_code: "10000" }, contact: { phone: "0600000000", email: "a@b.test" },
    representative: { first_name: "A", last_name: "B", title: "Gérant", phone: "0600000000", email: "a@b.test", power: "Procuration signée" },
    declarations: { accuracy_confirmed: false, representation_authorized: false },
  } as never;
  const html = renderToStaticMarkup(<ClientProfileForm organizationId="11111111-1111-4111-8111-111111111111" locale={locale} idempotencyKey="profile-test" profile={profile} messages={getClientOnboardingMessages(locale)} />);
  for (const name of ["legalForm", "sector", "representativeTitle", "representativePower"]) expect(html).toMatch(new RegExp(`<select[^>]*name="${name}"`, "u"));
  expect(html).toContain('value="Ancienne forme libre"');
  expect(html).toContain('value="Digital"');
  expect(html).toContain('value="SARL"');
  expect(html).not.toMatch(/<input[^>]*name="(legalForm|sector|representativeTitle)"/u);
});

it.each(["fr", "ar"] as const)("%s asks for the ICE only when the organization has none", locale => {
  const props = { organizationId: "11111111-1111-4111-8111-111111111111", locale, idempotencyKey: "profile-test", profile: null, messages: getClientOnboardingMessages(locale) };
  expect(renderToStaticMarkup(<ClientProfileForm {...props} iceMissing />)).toMatch(/<input(?=[^>]*name="ice")(?=[^>]*required="")[^>]*>/u);
  expect(renderToStaticMarkup(<ClientProfileForm {...props} />)).not.toContain('name="ice"');
});
