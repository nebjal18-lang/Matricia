import type { MatriciaBalance } from "./matricia-balance";

/** Steps of the monthly Matricia billing cycle shown to the provider (Gold Master §20.7). */
export type BillingCycleStep = "pre_statement" | "dispute" | "invoice" | "payment" | "reminders" | "restriction";

export const billingCycleSteps: readonly BillingCycleStep[] = ["pre_statement", "dispute", "invoice", "payment", "reminders", "restriction"];

/**
 * Where the provider stands in the cycle, from real billing facts:
 * an overdue balance is the restriction step, an open balance the payment step,
 * otherwise the month is accruing towards the next pre-statement.
 */
export function currentBillingCycleStep(balance: MatriciaBalance | null, today: string): BillingCycleStep | null {
  if (!balance) return null;
  if (balance.overdue) return "restriction";
  if (balance.due.length === 0 || !balance.nextDueOn) return "pre_statement";
  const daysLeft = Math.round((Date.parse(`${balance.nextDueOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  return daysLeft <= 3 ? "reminders" : "payment";
}

export function daysUntil(dueOn: string, today: string): number {
  return Math.round((Date.parse(`${dueOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}
