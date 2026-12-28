/**
 * Pure projections for the target home (analysis 2026-12-04, §3.2): company health from the
 * latest completed assessment, compact subscription line, and the "what to do now" ordering.
 */
export type HomeHealth =
  | { status: "none" }
  | { status: "unavailable" }
  | {
      status: "ready";
      runId: string;
      score: string;
      rating: "GOOD" | "ATTENTION" | "IMPORTANT" | "CRITICAL";
      completedAt: string;
      priorities: Array<{ key: string; score: string }>;
      recommendations: Array<{ id: string; title: string }>;
    };

export type HomeSubscription =
  | { status: "none"; canStartTrial: boolean }
  | { status: "unavailable" }
  | { status: "ready"; state: string; planCode: string | null; periodEnd: string | null; trialDaysLeft: number | null };

const DAY = 86_400_000;

export function toHomeHealth(input: {
  run: { id: string; score: string; rating: "GOOD" | "ATTENTION" | "IMPORTANT" | "CRITICAL"; completedAt: string } | null;
  subscores: ReadonlyArray<{ key: string; score: string }>;
  recommendations: ReadonlyArray<{ id: string; priority: number | null; titleFr: string; titleAr: string }>;
  locale: "fr" | "ar";
}): HomeHealth {
  if (!input.run) return { status: "none" };
  // OVERALL repeats the global score already shown: it is not a priority.
  const priorities = input.subscores.filter((item) => item.key !== "OVERALL")
    .sort((left, right) => Number(left.score) - Number(right.score))
    .slice(0, 3)
    .map((item) => ({ key: item.key, score: item.score }));
  const recommendations = [...input.recommendations]
    .sort((left, right) => (right.priority ?? 0) - (left.priority ?? 0))
    .slice(0, 3)
    .map((item) => ({ id: item.id, title: input.locale === "ar" ? item.titleAr : item.titleFr }));
  return { status: "ready", runId: input.run.id, score: input.run.score, rating: input.run.rating, completedAt: input.run.completedAt, priorities, recommendations };
}

export function toHomeSubscription(input: {
  subscription: { status: string; currentPeriodEnd: string | null; currentPlan: { code: string } | null } | null;
  canStartTrial: boolean;
  now: string;
}): HomeSubscription {
  if (!input.subscription) return { status: "none", canStartTrial: input.canStartTrial };
  const end = input.subscription.currentPeriodEnd ? Date.parse(input.subscription.currentPeriodEnd) : Number.NaN;
  const trialDaysLeft = input.subscription.status === "TRIAL_ACTIVE" && Number.isFinite(end)
    ? Math.max(0, Math.ceil((end - Date.parse(input.now)) / DAY))
    : null;
  return {
    status: "ready",
    state: input.subscription.status,
    planCode: input.subscription.currentPlan?.code ?? null,
    periodEnd: input.subscription.currentPeriodEnd,
    trialDaysLeft,
  };
}

/** Situations sorted by urgency: deliverable to validate first, assessment to do last. */
const URGENCY = ["DELIVERABLE", "APPROVAL", "CONTRACT", "INVOICE", "QUOTES", "DOCUMENT", "MESSAGE", "NEED", "DIAGNOSTIC"] as const;

export function sortByUrgency<T extends { situation: string; dueAt?: string | null }>(rows: readonly T[], limit = 3): T[] {
  const rank = (situation: string) => {
    const index = (URGENCY as readonly string[]).indexOf(situation);
    return index === -1 ? URGENCY.length : index;
  };
  return [...rows]
    .sort((left, right) => rank(left.situation) - rank(right.situation)
      || Date.parse(left.dueAt ?? "9999-12-31") - Date.parse(right.dueAt ?? "9999-12-31"))
    .slice(0, limit);
}

/** True when the organization has nothing yet: the home shows a single 3-step welcome. */
export function isEmptyHome(input: {
  counts: { openRequests: number | null; quotesToReview: number | null; activeMissions: number | null; pendingDecisions: number | null } | null;
  actionCount: number;
  health: HomeHealth;
  hasFeaturedProject: boolean;
}): boolean {
  if (!input.counts) return false;
  const values = [input.counts.openRequests, input.counts.quotesToReview, input.counts.activeMissions, input.counts.pendingDecisions];
  if (values.some((value) => value === null)) return false;
  return values.every((value) => value === 0) && input.actionCount === 0 && input.health.status === "none" && !input.hasFeaturedProject;
}

/** Cumulative activity at the end of each of the last six months, from real creation dates. */
export type HomeProgress =
  | { status: "unavailable" }
  | { status: "ready"; months: string[]; requests: number[]; offers: number[]; missions: number[] };

const MONTHS_SHOWN = 6;

export function toHomeProgress(input: { now: string; requests: readonly string[]; offers: readonly string[]; missions: readonly string[] }): HomeProgress {
  const now = new Date(input.now);
  const starts = Array.from({ length: MONTHS_SHOWN }, (_, index) => Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS_SHOWN - 1 - index), 1));
  const nextMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  const cumulate = (dates: readonly string[]) => {
    const times = dates.map((value) => Date.parse(value));
    return starts.map((_, index) => times.filter((time) => time < (starts[index + 1] ?? nextMonth)).length);
  };
  return {
    status: "ready",
    months: starts.map((start) => new Date(start).toISOString()),
    requests: cumulate(input.requests),
    offers: cumulate(input.offers),
    missions: cumulate(input.missions),
  };
}

export type HomeComparisonOffer = {
  quoteId: string;
  totalMinor: string;
  currency: string;
  durationDays: number;
  deliverablesCount: number;
  /** Bar lengths in percent of the highest offer: a comparison aid, never a score. */
  bars: { price: number; duration: number; deliverables: number };
};

export type HomeComparison =
  | { status: "unavailable" }
  | { status: "none" }
  | { status: "ready"; offers: HomeComparisonOffer[] };

/** The cheapest offers first, in the order of the stored comparison. Exact amounts stay strings. */
export function toHomeComparison(rows: ReadonlyArray<{ quoteId: string; totalMinor: string; currency: string; durationDays: number; deliverablesCount: number; priceRank: number }>, limit = 3): HomeComparison {
  if (!rows.length) return { status: "none" };
  const offers = [...rows].sort((left, right) => left.priceRank - right.priceRank).slice(0, limit);
  const highestPrice = offers.reduce((max, row) => (BigInt(row.totalMinor) > max ? BigInt(row.totalMinor) : max), BigInt(0));
  const longest = Math.max(...offers.map((row) => row.durationDays));
  const most = Math.max(...offers.map((row) => row.deliverablesCount));
  const share = (value: number, max: number) => (max > 0 ? Math.round((value / max) * 100) : 0);
  return {
    status: "ready",
    offers: offers.map((row) => ({
      quoteId: row.quoteId,
      totalMinor: row.totalMinor,
      currency: row.currency,
      durationDays: row.durationDays,
      deliverablesCount: row.deliverablesCount,
      bars: {
        price: highestPrice > BigInt(0) ? Number((BigInt(row.totalMinor) * BigInt(100)) / highestPrice) : 0,
        duration: share(row.durationDays, longest),
        deliverables: share(row.deliverablesCount, most),
      },
    })),
  };
}
