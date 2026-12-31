import type { AdminProviderInvoice,AdminProviderPayment } from "@/modules/admin/data/providers/model";

export type ProviderBalance = { organizationId: string; name: string; currency: string; outstandingMinor: string; unallocatedMinor: string; openInvoices: number; oldestDueOn: string | null };

/** What each provider still owes the platform, and what they paid without it being matched to an invoice. Biggest debt first. */
export function providerBalances(invoices: readonly AdminProviderInvoice[], payments: readonly AdminProviderPayment[]): ProviderBalance[] {
  const balances = new Map<string, { organizationId: string; name: string; currency: string; outstanding: bigint; unallocated: bigint; openInvoices: number; oldestDueOn: string | null }>();
  const at = (row: { providerOrganizationId: string; providerName: string; currency: string }) => {
    const key = `${row.providerOrganizationId}|${row.currency}`;
    const current = balances.get(key) ?? { organizationId: row.providerOrganizationId, name: row.providerName, currency: row.currency, outstanding: 0n, unallocated: 0n, openInvoices: 0, oldestDueOn: null };
    balances.set(key, current);
    return current;
  };
  for (const invoice of invoices) {
    if (BigInt(invoice.outstandingMinor) <= 0n) continue;
    const balance = at(invoice);
    balance.outstanding += BigInt(invoice.outstandingMinor);
    balance.openInvoices += 1;
    if (!balance.oldestDueOn || invoice.dueOn < balance.oldestDueOn) balance.oldestDueOn = invoice.dueOn;
  }
  for (const payment of payments) if (BigInt(payment.unallocatedMinor) > 0n) at(payment).unallocated += BigInt(payment.unallocatedMinor);
  return [...balances.values()]
    .sort((a, b) => (a.outstanding === b.outstanding ? a.name.localeCompare(b.name) : a.outstanding > b.outstanding ? -1 : 1))
    .map(({ outstanding, unallocated, ...rest }) => ({ ...rest, outstandingMinor: outstanding.toString(), unallocatedMinor: unallocated.toString() }));
}
