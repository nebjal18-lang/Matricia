import type { ProviderHomeSnapshot } from "./repository";

/**
 * Which home the provider sees (PROVIDER_SPACE_CONTENT_ANALYSIS_2026-12-04 §3.2):
 * - "unqualified": qualification progress, what it unlocks, partner contract;
 * - "qualified": to-do list, indicators, current week, reputation, Matricia balance;
 * - "restricted": what is blocked, why, how to request a review;
 * - "unavailable": the snapshot could not be read.
 */
export type ProviderHomeView = "unqualified" | "qualified" | "restricted" | "unavailable";

export function resolveProviderHomeView(snapshot: ProviderHomeSnapshot | undefined): ProviderHomeView {
  if (!snapshot || snapshot.status !== "success") return "unavailable";
  const folder = snapshot.qualification?.folderState ?? null;
  if (folder === "restricted") return "restricted";
  if (folder === "qualified" || snapshot.stage === "qualified") return "qualified";
  if (snapshot.stage === null && folder === null) return "unavailable";
  return "unqualified";
}
