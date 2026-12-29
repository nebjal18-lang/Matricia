import type { ClientOnboardingOrganization } from "@/modules/client/screens/onboarding/actions";
import type { CompanyFile } from "@/modules/client/screens/spaces/company-board";

/** Legal file of the company as shown on « Mon entreprise ». What was never filled in stays null. */
export function toCompanyFile(record: Pick<ClientOnboardingOrganization, "legalName" | "ice" | "latestProfile">): CompanyFile {
  const profile = record.latestProfile?.data;
  const address = profile ? [profile.registered_address.line1, [profile.registered_address.postal_code, profile.registered_city].filter(Boolean).join(" ")].filter(Boolean).join(", ") : null;
  return {
    legalName: record.legalName,
    ice: record.ice,
    activity: profile?.activity ?? null,
    address: address || null,
    phone: profile?.contact.phone ?? null,
    email: profile?.contact.email ?? null,
  };
}
