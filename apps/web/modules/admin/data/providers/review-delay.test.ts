import { describe, expect, it } from "vitest";
import { describeProviderReviewDelay, describeProviderReviewSummary, PROVIDER_REVIEW_WARNING_RATIO, providerReviewDelay, summarizeProviderReviewDelays } from "./review-delay";
import { formatReviewBusinessDays } from "@/modules/shared/lib/provider-review-sla";

const HOUR = 3_600_000;
const start = "2026-12-14T09:00:00.000Z"; // lundi
const due = "2026-12-16T09:00:00.000Z"; // mercredi : 2 jours ouvrés plus tard
const at = (hours: number) => new Date(Date.parse(start) + hours * HOUR);
const input = { companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, reviewDueAt: due, slaBusinessDays: 2 };

describe("délai de revue en jours ouvrés (plan 4.6)", () => {
  it("garde 75 % comme seuil par défaut d'échéance proche", () => {
    expect(PROVIDER_REVIEW_WARNING_RATIO).toBe(0.75);
  });

  it("dans le délai : heures écoulées et restantes jusqu'à l'échéance fournie par la base", () => {
    expect(providerReviewDelay({ ...input, now: at(5) })).toEqual({ state: "ON_TRACK", slaBusinessDays: 2, elapsedHours: 5, remainingHours: 43, overdueHours: 0 });
  });

  it("échéance proche à partir du seuil, délai dépassé après l'échéance", () => {
    expect(providerReviewDelay({ ...input, now: at(36) })?.state).toBe("DUE_SOON");
    expect(providerReviewDelay({ ...input, now: at(48) })?.state).toBe("DUE_SOON");
    expect(providerReviewDelay({ ...input, now: at(53) })).toEqual({ state: "OVERDUE", slaBusinessDays: 2, elapsedHours: 53, remainingHours: 0, overdueHours: 5 });
  });

  it("un week-end dans le délai allonge l'échéance : pas de retard à 60 h quand la base donne un lundi", () => {
    const friday = "2026-12-18T09:00:00.000Z";
    const tuesday = "2026-12-22T09:00:00.000Z";
    const now = new Date(Date.parse(friday) + 60 * HOUR);
    expect(providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: friday, reviewDueAt: tuesday, slaBusinessDays: 2, now })?.state).toBe("ON_TRACK");
  });

  it("le seuil d'échéance proche suit le réglage de la base", () => {
    expect(providerReviewDelay({ ...input, warningRatio: 0.5, now: at(24) })?.state).toBe("DUE_SOON");
    expect(providerReviewDelay({ ...input, warningRatio: 0.95, now: at(40) })?.state).toBe("ON_TRACK");
    expect(providerReviewDelay({ ...input, warningRatio: 5, now: at(36) })?.state).toBe("DUE_SOON");
  });

  it("aucun indicateur sans dossier en revue, sans date lisible, sans échéance ou sans délai annoncé", () => {
    expect(providerReviewDelay({ ...input, companyStatus: "VERIFIED", now: at(5) })).toBeNull();
    expect(providerReviewDelay({ ...input, reviewRequestedAt: null, now: at(5) })).toBeNull();
    expect(providerReviewDelay({ ...input, reviewRequestedAt: "pas une date", now: at(5) })).toBeNull();
    expect(providerReviewDelay({ ...input, reviewDueAt: null, now: at(5) })).toBeNull();
    expect(providerReviewDelay({ ...input, reviewDueAt: start, now: at(5) })).toBeNull();
    expect(providerReviewDelay({ ...input, slaBusinessDays: null, now: at(5) })).toBeNull();
    expect(providerReviewDelay({ ...input, slaBusinessDays: 0, now: at(5) })).toBeNull();
  });

  it("libellés FR et AR avec le délai annoncé en jours ouvrés", () => {
    const onTrack = providerReviewDelay({ ...input, now: at(5) })!;
    const overdue = providerReviewDelay({ ...input, now: at(53) })!;
    expect(describeProviderReviewDelay(onTrack, "fr")).toEqual({ label: "Dans le délai", detail: "En revue depuis 5 h, il reste 43 h sur le délai annoncé (2 jours ouvrés)." });
    expect(describeProviderReviewDelay(overdue, "fr")).toEqual({ label: "Délai dépassé", detail: "En revue depuis 53 h, soit 5 h de retard sur le délai annoncé (2 jours ouvrés)." });
    expect(describeProviderReviewDelay(overdue, "ar").label).toBe("تجاوز الأجل");
    expect(describeProviderReviewDelay(overdue, "ar").detail).toContain("يومَا عمل");
    expect(describeProviderReviewDelay(onTrack, "ar").label).toBe("ضمن الأجل");
  });

  it("accorde le nombre de jours ouvrés dans les deux langues", () => {
    expect(formatReviewBusinessDays(1, "fr")).toBe("1 jour ouvré");
    expect(formatReviewBusinessDays(3, "fr")).toBe("3 jours ouvrés");
    expect(formatReviewBusinessDays(1, "ar")).toBe("يوم عمل واحد");
    expect(formatReviewBusinessDays(2, "ar")).toBe("يومَا عمل");
    expect(formatReviewBusinessDays(5, "ar")).toBe("5 أيام عمل");
    expect(formatReviewBusinessDays(12, "ar")).toBe("12 يوم عمل");
  });

  it("synthèse : compte les dossiers en revue par état et reprend le délai annoncé", () => {
    const delays = [
      providerReviewDelay({ ...input, now: at(5) }),
      providerReviewDelay({ ...input, now: at(40) }),
      providerReviewDelay({ ...input, now: at(60) }),
      providerReviewDelay({ ...input, now: at(70) }),
      null,
    ];
    const summary = summarizeProviderReviewDelays(delays, 2);
    expect(summary).toEqual({ underReview: 4, dueSoon: 1, overdue: 2, slaBusinessDays: 2 });
    expect(summarizeProviderReviewDelays(delays).slaBusinessDays).toBe(2);
    expect(summarizeProviderReviewDelays([null]).slaBusinessDays).toBeNull();
  });

  it("phrase de synthèse FR et AR, vide sans dossier en revue, sans délai inventé", () => {
    const late = { underReview: 2, dueSoon: 0, overdue: 1, slaBusinessDays: 2 };
    expect(describeProviderReviewSummary(late, "fr")).toBe("2 dossier(s) en revue, dont 1 hors du délai annoncé (2 jours ouvrés).");
    expect(describeProviderReviewSummary(late, "ar")).toContain("يومَا عمل");
    const calm = { underReview: 1, dueSoon: 0, overdue: 0, slaBusinessDays: 2 };
    expect(describeProviderReviewSummary(calm, "fr")).toBe("1 dossier(s) en revue, aucun hors du délai annoncé (2 jours ouvrés).");
    expect(describeProviderReviewSummary({ ...calm, slaBusinessDays: null }, "fr")).toBe("1 dossier(s) en revue, aucun hors du délai annoncé.");
    expect(describeProviderReviewSummary({ underReview: 0, dueSoon: 0, overdue: 0, slaBusinessDays: 2 }, "fr")).toBeNull();
  });
});
