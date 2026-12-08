/**
 * The provider never chooses ledger accounts: a payment to Matricia always books
 * MATRICIA_COMMISSION_CASH_<CUR> against MATRICIA_COMMISSION_RECEIVABLE_<CUR>.
 * Returns null when the pair is not provisioned, so the explicit choice stays available.
 */
export function matriciaPaymentAccounts(accounts: ReadonlyArray<{ id: string; code: string }>): { cash: string; receivable: string } | null {
  const cash = accounts.filter((account) => account.code.startsWith("MATRICIA_COMMISSION_CASH_"));
  const receivable = accounts.filter((account) => account.code.startsWith("MATRICIA_COMMISSION_RECEIVABLE_"));
  return cash.length === 1 && receivable.length === 1 ? { cash: cash[0]!.id, receivable: receivable[0]!.id } : null;
}
