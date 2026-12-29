import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("./actions", () => ({ saveClientProfile: vi.fn() }));
import { ClientProfileForm } from "./profile-form";
import { getClientOnboardingMessages } from "./messages";

it.each(["fr", "ar"] as const)("%s prevents edits before hydration can preserve the profile input", locale => {
  const html = renderToStaticMarkup(<ClientProfileForm organizationId="11111111-1111-4111-8111-111111111111" locale={locale} idempotencyKey="profile-test" profile={null} messages={getClientOnboardingMessages(locale)} />);
  const fieldsets = html.match(/<fieldset\b[^>]*>/gu) ?? [];
  expect(fieldsets.length).toBeGreaterThan(0);
  expect(fieldsets.every(tag => tag.includes('disabled=""'))).toBe(true);
  expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/u);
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
