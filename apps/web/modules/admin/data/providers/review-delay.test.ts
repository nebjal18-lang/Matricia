import { describe, expect, it } from "vitest";
import { describeProviderReviewDelay, describeProviderReviewSummary, PROVIDER_REVIEW_SLA_HOURS, providerReviewDelay, summarizeProviderReviewDelays } from "./review-delay";

const start = "2026-12-10T08:00:00.000Z";
const at = (hours: number) => new Date(Date.parse(start) + hours * 3_600_000);

describe("providerReviewDelay", () => {
  it("annonce 48 h", () => {
    expect(PROVIDER_REVIEW_SLA_HOURS).toBe(48);
  });

  it("dossier récent : dans le délai", () => {
    expect(providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(5) })).toEqual({
      state: "ON_TRACK", slaHours: 48, elapsedHours: 5, remainingHours: 43, overdueHours: 0,
    });
  });

  it("75 % du délai écoulé : échéance proche", () => {
    expect(providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(35.9) })?.state).toBe("ON_TRACK");
    expect(providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(36) })?.state).toBe("DUE_SOON");
  });

  it("pile 48 h : encore dans le délai ; au-delà : dépassé", () => {
    const exact = providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(48) });
    expect(exact).toMatchObject({ state: "DUE_SOON", remainingHours: 0, overdueHours: 0 });
    const late = providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(53.5) });
    expect(late).toMatchObject({ state: "OVERDUE", elapsedHours: 53, remainingHours: 0, overdueHours: 5 });
  });

  it("n'affiche rien hors revue, sans date ou avec une date illisible", () => {
    for (const companyStatus of ["VERIFIED", "REJECTED", "SUSPENDED", "PROFILE_INCOMPLETE"]) {
      expect(providerReviewDelay({ companyStatus, reviewRequestedAt: start, now: at(100) })).toBeNull();
    }
    expect(providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: null, now: at(100) })).toBeNull();
    expect(providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: undefined, now: at(100) })).toBeNull();
    expect(providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: "pas une date", now: at(100) })).toBeNull();
    expect(providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: new Date(Number.NaN) })).toBeNull();
  });

  it("une date de début dans le futur (horloges décalées) ne donne jamais un temps négatif", () => {
    expect(providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(-3) })).toMatchObject({
      state: "ON_TRACK", elapsedHours: 0, remainingHours: 48, overdueHours: 0,
    });
  });

  it("un délai configuré invalide n'affiche rien", () => {
    expect(providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(5), slaHours: 0 })).toBeNull();
    expect(providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(5), slaHours: -1 })).toBeNull();
  });
});

describe("describeProviderReviewDelay", () => {
  const onTrack = providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(5) })!;
  const soon = providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(40) })!;
  const overdue = providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(53) })!;

  it("FR", () => {
    expect(describeProviderReviewDelay(onTrack, "fr")).toEqual({ label: "Dans le délai", detail: "En revue depuis 5 h, il reste 43 h sur le délai annoncé (48 h)." });
    expect(describeProviderReviewDelay(soon, "fr").label).toBe("Échéance proche");
    expect(describeProviderReviewDelay(overdue, "fr")).toEqual({ label: "Délai dépassé", detail: "En revue depuis 53 h, soit 5 h de retard sur le délai annoncé (48 h)." });
  });

  it("AR", () => {
    expect(describeProviderReviewDelay(onTrack, "ar").label).toBe("ضمن الأجل");
    expect(describeProviderReviewDelay(soon, "ar").label).toBe("الأجل يقترب");
    const late = describeProviderReviewDelay(overdue, "ar");
    expect(late.label).toBe("تجاوز الأجل");
    expect(late.detail).toContain("53");
    expect(late.detail).toContain("5");
    expect(late.detail).toContain("48");
  });
});

describe("synthèse de la file", () => {
  const delay = (hours: number) => providerReviewDelay({ companyStatus: "UNDER_REVIEW", reviewRequestedAt: start, now: at(hours) });

  it("compte les dossiers par état et ignore ceux sans délai calculable", () => {
    const summary = summarizeProviderReviewDelays([delay(2), delay(40), delay(60), delay(100), null]);
    expect(summary).toEqual({ underReview: 4, dueSoon: 1, overdue: 2, slaHours: 48 });
  });

  it("phrase FR et AR, vide sans dossier en revue", () => {
    const late = summarizeProviderReviewDelays([delay(2), delay(60)]);
    expect(describeProviderReviewSummary(late, "fr")).toBe("2 dossier(s) en revue, dont 1 hors du délai annoncé (48 h).");
    expect(describeProviderReviewSummary(late, "ar")).toContain("48");
    const calm = summarizeProviderReviewDelays([delay(2)]);
    expect(describeProviderReviewSummary(calm, "fr")).toBe("1 dossier(s) en revue, aucun hors du délai annoncé (48 h).");
    expect(describeProviderReviewSummary(calm, "ar")).toContain("لا ملف متأخر");
    expect(describeProviderReviewSummary(summarizeProviderReviewDelays([]), "fr")).toBeNull();
  });
});
