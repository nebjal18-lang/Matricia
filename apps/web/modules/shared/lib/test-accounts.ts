/**
 * Accounts an administrator marked as test accounts (list_test_accounts_v1).
 * No naming pattern is involved: `names` only holds names that no unmarked organization bears,
 * for queues whose rows carry no identifier.
 */
export type TestAccounts = { ids: readonly string[]; names: readonly string[] };

export const noTestAccounts: TestAccounts = { ids: [], names: [] };

export function isTestAccount(
  accounts: TestAccounts | undefined,
  organization: { id?: string | null | undefined; names?: ReadonlyArray<string | null | undefined> },
): boolean {
  if (!accounts) return false;
  // A known identifier decides alone.
  if (organization.id) return accounts.ids.includes(organization.id);
  return (organization.names ?? []).some((name) => Boolean(name) && accounts.names.includes(name!.trim()));
}
