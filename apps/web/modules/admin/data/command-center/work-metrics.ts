import { z } from "zod";

/** Ligne minimale d’un dossier admin pour la mesure (aucune donnée métier ni personnelle). */
export const workMetricRowSchema = z.object({
  source_kind: z.string(),
  status: z.string(),
  due_at: z.string(),
  created_at: z.string(),
  claimed_at: z.string().nullable(),
  updated_at: z.string(),
});
export type WorkMetricRow = z.infer<typeof workMetricRowSchema>;

export type WeeklyWorkMetric = {
  /** Lundi de la semaine (UTC), AAAA-MM-JJ. */
  weekStart: string;
  resolved: number;
  resolvedLate: number;
  /** Durée médiane de traitement en heures (création → clôture), arrondie à l’heure. */
  medianHours: number | null;
};

export type WorkMetrics = {
  weeks: WeeklyWorkMetric[];
  openOverdue: number;
  medianClaimHours: number | null;
  trend: "better" | "worse" | "stable" | "unknown";
};

const CLOSED = new Set(["RESOLVED", "DISMISSED"]);
const OPEN = new Set(["OPEN", "CLAIMED", "WAITING_INFORMATION"]);
const HOUR = 3_600_000;

function weekStart(date: Date): string {
  const day = (date.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - day));
  return monday.toISOString().slice(0, 10);
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
  return Math.round(value);
}

/**
 * Mesure hebdomadaire des dossiers clos sur `weekCount` semaines.
 * La date de clôture est `updated_at` d’un dossier RESOLVED/DISMISSED (état final non modifiable).
 */
export function computeWorkMetrics(rows: WorkMetricRow[], now: string, weekCount = 8): WorkMetrics {
  const nowDate = new Date(now);
  const currentWeek = weekStart(nowDate);
  const weekKeys: string[] = [];
  for (let index = weekCount - 1; index >= 0; index -= 1) {
    const date = new Date(`${currentWeek}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - index * 7);
    weekKeys.push(date.toISOString().slice(0, 10));
  }
  const buckets = new Map(weekKeys.map((key) => [key, { resolved: 0, late: 0, durations: [] as number[] }]));
  const claimDurations: number[] = [];
  let openOverdue = 0;
  for (const row of rows) {
    const created = Date.parse(row.created_at);
    if (row.claimed_at) claimDurations.push((Date.parse(row.claimed_at) - created) / HOUR);
    if (OPEN.has(row.status) && Date.parse(row.due_at) < nowDate.getTime()) openOverdue += 1;
    if (!CLOSED.has(row.status)) continue;
    const closed = new Date(row.updated_at);
    const bucket = buckets.get(weekStart(closed));
    if (!bucket) continue;
    bucket.resolved += 1;
    if (closed.getTime() > Date.parse(row.due_at)) bucket.late += 1;
    bucket.durations.push((closed.getTime() - created) / HOUR);
  }
  const weeks = weekKeys.map((key) => {
    const bucket = buckets.get(key)!;
    return { weekStart: key, resolved: bucket.resolved, resolvedLate: bucket.late, medianHours: median(bucket.durations) };
  });
  const previous = weeks.at(-2);
  const last = weeks.at(-1);
  let trend: WorkMetrics["trend"] = "unknown";
  if (previous && last && previous.resolved > 0 && last.resolved > 0) {
    const previousRate = previous.resolvedLate / previous.resolved;
    const lastRate = last.resolvedLate / last.resolved;
    trend = lastRate < previousRate ? "better" : lastRate > previousRate ? "worse" : "stable";
  }
  return { weeks, openOverdue, medianClaimHours: median(claimDurations), trend };
}
