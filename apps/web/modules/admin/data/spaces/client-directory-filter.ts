import { isTestAccount, type TestAccounts } from "@/modules/shared/lib/test-accounts";
import type { AdminClientCase } from "@/modules/admin/data/clients/model";
import { actorOrganizationLabel } from "./actor-presentation";

type ClientOrganization = { id: string; display_name: string; legal_name: string; status: string };

export type ClientDirectoryFilter = {
  search?: string | undefined;
  status?: string | undefined;
  compliance?: string | undefined;
  includeFixtures?: boolean;
  testAccounts?: TestAccounts | undefined;
};

export function matchClientCase(cases: AdminClientCase[], org: { display_name: string; legal_name: string }) {
  return cases.find((item) => item.organizationName === org.display_name || item.organizationName === org.legal_name)
    ?? cases.find((item) => actorOrganizationLabel(item.organizationName, "fr") === actorOrganizationLabel(org.display_name, "fr"));
}

/** Règle unique de l'annuaire clients : l'écran et son export listent les mêmes organisations. */
export function filterClientDirectory<T extends ClientOrganization>(organizations: readonly T[], cases: AdminClientCase[], filter: ClientDirectoryFilter) {
  const { search, status, compliance, includeFixtures } = filter;
  const showFixtures = includeFixtures || Boolean(search?.trim());
  const directory = showFixtures ? [...organizations] : organizations.filter((org) => !isTestAccount(filter.testAccounts, { id: org.id, names: [org.display_name, org.legal_name] }));
  const filtered = directory.filter((org) => {
    if (status && status !== "all" && org.status !== status) return false;
    if (compliance && compliance !== "all" && (matchClientCase(cases, org)?.status ?? "NONE") !== compliance) return false;
    return !search || `${org.display_name} ${org.legal_name}`.toLowerCase().includes(search.toLowerCase());
  });
  return { directory, filtered, showFixtures };
}
