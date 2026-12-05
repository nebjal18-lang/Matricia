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
  const priorities = [...input.subscores]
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
