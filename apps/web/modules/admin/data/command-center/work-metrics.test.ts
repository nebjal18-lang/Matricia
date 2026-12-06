import { describe, expect, it } from "vitest";
import { computeWorkMetrics, type WorkMetricRow } from "./work-metrics";

const now = "2026-12-06T12:00:00Z"; // samedi ; semaine du lundi 2026-11-30
const row = (overrides: Partial<WorkMetricRow>): WorkMetricRow => ({
  source_kind: "APPROVAL",
  status: "RESOLVED",
  due_at: "2026-12-03T00:00:00Z",
  created_at: "2026-12-01T00:00:00Z",
  claimed_at: null,
  updated_at: "2026-12-02T00:00:00Z",
  ...overrides,
});

describe("computeWorkMetrics", () => {
  it("regroupe les dossiers clos par semaine et calcule retards et durée médiane", () => {
    const metrics = computeWorkMetrics([
      row({}),
      row({ updated_at: "2026-12-04T00:00:00Z" }),
      row({ status: "DISMISSED", created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T10:00:00Z" }),
      row({ updated_at: "2026-11-25T00:00:00Z", created_at: "2026-11-24T00:00:00Z", due_at: "2026-11-30T00:00:00Z" }),
    ], now);
    expect(metrics.weeks).toHaveLength(8);
    const last = metrics.weeks.at(-1)!;
    expect(last).toEqual({ weekStart: "2026-11-30", resolved: 3, resolvedLate: 1, medianHours: 24 });
    expect(metrics.weeks.at(-2)).toEqual({ weekStart: "2026-11-23", resolved: 1, resolvedLate: 0, medianHours: 24 });
    expect(metrics.trend).toBe("worse");
  });

  it("compte les dossiers ouverts en retard et la prise en charge médiane", () => {
    const metrics = computeWorkMetrics([
      row({ status: "OPEN", due_at: "2026-12-05T00:00:00Z", claimed_at: null }),
      row({ status: "CLAIMED", due_at: "2026-12-10T00:00:00Z", claimed_at: "2026-12-01T02:00:00Z" }),
      row({ status: "WAITING_INFORMATION", due_at: "2026-12-01T00:00:00Z", claimed_at: "2026-12-01T06:00:00Z" }),
    ], now);
    expect(metrics.openOverdue).toBe(2);
    expect(metrics.medianClaimHours).toBe(4);
  });

  it("ignore les clôtures hors fenêtre et signale une tendance inconnue sans données", () => {
    const metrics = computeWorkMetrics([row({ updated_at: "2026-01-01T00:00:00Z" })], now);
    expect(metrics.weeks.every((week) => week.resolved === 0)).toBe(true);
    expect(metrics.trend).toBe("unknown");
    expect(metrics.medianClaimHours).toBeNull();
  });
});
