import { describe, expect, it } from "vitest";
import { toHomeComparison, toHomeProgress } from "./extras-model";
import { buildClientHomeTodoRows, clientHomeSteps, clientJourneySteps, splitProjectTitle } from "./view-model";

describe("client home overview", () => {
  it("accumulates real creation dates over the last six months", () => {
    const progress = toHomeProgress({ now: "2026-12-27T10:00:00Z", requests: ["2026-01-05T00:00:00Z", "2026-10-02T00:00:00Z", "2026-12-20T00:00:00Z"], offers: ["2026-12-01T00:00:00Z"], missions: [] });
    expect(progress).toMatchObject({ status: "ready", requests: [1, 1, 1, 2, 2, 3], offers: [0, 0, 0, 0, 0, 1], missions: [0, 0, 0, 0, 0, 0] });
    expect(progress.status === "ready" && progress.months[0]).toBe("2026-07-01T00:00:00.000Z");
  });

  it("compares offers relative to the highest one and keeps exact amounts", () => {
    const row = (quoteId: string, totalMinor: string, durationDays: number, deliverablesCount: number, priceRank: number) => ({ quoteId, totalMinor, currency: "MAD", durationDays, deliverablesCount, priceRank });
    const comparison = toHomeComparison([row("b", "90071992547409930", 30, 2, 2), row("a", "45035996273704965", 60, 4, 1)]);
    expect(comparison).toEqual({ status: "ready", offers: [
      { quoteId: "a", totalMinor: "45035996273704965", currency: "MAD", durationDays: 60, deliverablesCount: 4, bars: { price: 50, duration: 100, deliverables: 100 } },
      { quoteId: "b", totalMinor: "90071992547409930", currency: "MAD", durationDays: 30, deliverablesCount: 2, bars: { price: 100, duration: 50, deliverables: 50 } },
    ] });
    expect(toHomeComparison([])).toEqual({ status: "none" });
  });

  it("folds the request stages into four steps", () => {
    const states = (status: string) => clientHomeSteps(clientJourneySteps(status)).map((step) => step.state);
    expect(states("DRAFT")).toEqual(["current", "todo", "todo", "todo"]);
    expect(states("QUOTES_RECEIVED")).toEqual(["done", "current", "todo", "todo"]);
    expect(states("CONTRACT_PENDING")).toEqual(["done", "done", "current", "todo"]);
  });

  it("titles a free-text need without losing its content", () => {
    expect(splitProjectTitle("Déploiement de la marque : identité et supports.")).toEqual({ title: "Déploiement de la marque", detail: "Identité et supports." });
    expect(splitProjectTitle("Refonte du site vitrine.")).toEqual({ title: "Refonte du site vitrine", detail: null });
    const long = "Nous cherchons un prestataire capable de reprendre entièrement notre communication annuelle";
    expect(splitProjectTitle(long)).toMatchObject({ detail: long });
  });

  it("adds the pending decisions only when no inbox item already covers them", () => {
    const base = { featured: null, pendingDecisions: 2, locale: "fr" as const, organizationQuery: "", nextStepLabel: "", decisionsLabel: "2 décisions" };
    expect(buildClientHomeTodoRows({ ...base, items: [] })).toMatchObject([{ id: "pending-decisions", dossier: "2 décisions", href: "/fr/client/missions" }]);
    const approval = { id: "a", kind: "APPROVAL" as const, title: "Budget", detail: "", organizationName: null, organizationId: null, priority: "HIGH" as const, mandatory: true, href: "/fr/x", occurredAt: "2026-12-01T00:00:00Z", dueAt: null, requiresHumanReview: true };
    expect(buildClientHomeTodoRows({ ...base, items: [approval] }).map((row) => row.id)).toEqual(["a"]);
  });
});
