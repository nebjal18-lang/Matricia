import type { ProviderQualificationProgress } from "@/modules/provider/data/qualification/progress";
import type { ProviderHomeCounts } from "./view-model";

export type ProviderJourneyStepId = "profile" | "qualification" | "opportunities" | "quotes" | "missions" | "reputation";
export type ProviderJourneyState = "done" | "current" | "upcoming";
/** `value` is the figure shown under the step; null when it is unknown or has no meaning yet. */
export type ProviderJourneyStep = { id: ProviderJourneyStepId; state: ProviderJourneyState; value: number | null };

export type ProviderJourneyInput = {
  qualification: ProviderQualificationProgress | null;
  acceptedServices: number | null;
  counts: ProviderHomeCounts;
  /** Everything received, sent and won so far; null when the history is unreadable. */
  totals: { requests: number; offers: number; missions: number } | null;
  publishedFeedback: number | null;
};

const some = (value: number | null | undefined) => (value ?? 0) > 0;

/**
 * The six steps of a provider, from the profile to the first published feedback. A step is done when the
 * records prove it; the first step not done is the current one, the others are still to come.
 */
export function providerJourney(input: ProviderJourneyInput): ProviderJourneyStep[] {
  const { qualification, counts, totals } = input;
  const folder = (id: string) => qualification?.steps.find((step) => step.id === id)?.done ?? false;
  const qualified = qualification?.folderState === "qualified";
  const steps: Array<{ id: ProviderJourneyStepId; done: boolean; value: number | null }> = [
    { id: "profile", done: qualified || (folder("company") && folder("services")), value: qualification?.percent ?? null },
    { id: "qualification", done: qualified, value: input.acceptedServices },
    { id: "opportunities", done: some(totals?.requests) || some(counts.consultationsDue) || some(counts.quotesInProgress), value: counts.consultationsDue },
    { id: "quotes", done: some(totals?.offers) || some(counts.quotesInProgress), value: counts.quotesInProgress },
    { id: "missions", done: some(totals?.missions) || some(counts.activeMissions), value: counts.activeMissions },
    { id: "reputation", done: some(input.publishedFeedback), value: input.publishedFeedback },
  ];
  const current = steps.findIndex((step) => !step.done);
  return steps.map((step, index) => ({ id: step.id, value: step.value, state: step.done ? "done" : index === current ? "current" : "upcoming" }));
}
