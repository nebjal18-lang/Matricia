import { describe, expect, it } from "vitest";
import { providerJourney, type ProviderJourneyInput } from "./journey";
import type { ProviderQualificationProgress } from "@/modules/provider/data/qualification/progress";

const progress = (folderState: ProviderQualificationProgress["folderState"], done: string[]): ProviderQualificationProgress => ({
  steps: (["company", "services", "documents", "questionnaire", "capacity", "contract"] as const).map((id) => ({ id, done: done.includes(id) })),
  completed: done.length, total: 6, percent: Math.round((done.length / 6) * 100), nextStep: null, folderState, partnerContract: "to_sign", services: "declared",
});
const input = (overrides: Partial<ProviderJourneyInput> = {}): ProviderJourneyInput => ({
  qualification: progress("incomplete", []),
  acceptedServices: 0,
  counts: { consultationsDue: 0, quotesInProgress: 0, activeMissions: 0, deliverablesDue: 0, invoicesOutstanding: 0 },
  totals: { requests: 0, offers: 0, missions: 0 },
  publishedFeedback: 0,
  ...overrides,
});
const states = (value: ProviderJourneyInput) => providerJourney(value).map((step) => step.state);

describe("providerJourney", () => {
  it("starts a new provider on the profile step", () => {
    expect(states(input())).toEqual(["current", "upcoming", "upcoming", "upcoming", "upcoming", "upcoming"]);
  });

  it("moves to the qualification once the company and services are declared", () => {
    expect(states(input({ qualification: progress("incomplete", ["company", "services"]) }))).toEqual(["done", "current", "upcoming", "upcoming", "upcoming", "upcoming"]);
  });

  it("keeps past work done even when nothing is waiting today", () => {
    const steps = providerJourney(input({ qualification: progress("qualified", []), acceptedServices: 3, totals: { requests: 4, offers: 3, missions: 1 } }));
    expect(steps.map((step) => step.state)).toEqual(["done", "done", "done", "done", "done", "current"]);
    expect(steps[2]?.value).toBe(0);
  });

  it("does not claim a step when its facts are unreadable", () => {
    const unread = { consultationsDue: null, quotesInProgress: null, activeMissions: null, deliverablesDue: null, invoicesOutstanding: null };
    const steps = providerJourney(input({ qualification: progress("qualified", []), acceptedServices: null, counts: unread, totals: null, publishedFeedback: null }));
    expect(steps.map((step) => step.state)).toEqual(["done", "done", "current", "upcoming", "upcoming", "upcoming"]);
    expect(steps[2]?.value).toBeNull();
  });
});
