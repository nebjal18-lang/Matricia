/**
 * "Ce que je dois à Matricia": amount due per currency and next due date,
 * computed from the Matricia invoices in exact minor units (never floats).
 */
export type MatriciaBalanceInvoice = { currency: string; outstandingMinor: string; dueOn: string; paymentStatus: string };

export type MatriciaBalance = {
  /** Outstanding amount per currency, minor units as decimal strings. */
  due: Array<{ currency: string; amountMinor: string }>;
  nextDueOn: string | null;
  overdue: boolean;
  /** At least one invoice can still be spread over a payment plan. */
  planEligible: boolean;
};

const MINOR = /^\d+$/;

export function summarizeMatriciaBalance(invoices: readonly MatriciaBalanceInvoice[], today: string): MatriciaBalance {
  const totals = new Map<string, bigint>();
  let nextDueOn: string | null = null;
  let overdue = false;
  for (const invoice of invoices) {
    if (!MINOR.test(invoice.outstandingMinor)) continue;
    const outstanding = BigInt(invoice.outstandingMinor);
    if (outstanding === 0n || invoice.paymentStatus === "PAID") continue;
    totals.set(invoice.currency, (totals.get(invoice.currency) ?? 0n) + outstanding);
    if (nextDueOn === null || invoice.dueOn < nextDueOn) nextDueOn = invoice.dueOn;
    if (invoice.dueOn < today) overdue = true;
  }
  return {
    due: [...totals.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([currency, amount]) => ({ currency, amountMinor: amount.toString() })),
    nextDueOn,
    overdue,
    planEligible: totals.size > 0,
  };
}
