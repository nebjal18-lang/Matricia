import { z } from "zod";

export const quickAvailabilityStatuses = ["AVAILABLE", "LIMITED", "FULL", "PAUSED"] as const;
export type QuickAvailabilityStatus = (typeof quickAvailabilityStatuses)[number];

export const quickAvailabilityInputSchema = z.object({
  organizationId: z.string().uuid(),
  capacityStatus: z.enum(quickAvailabilityStatuses),
  idempotencyKey: z.string().uuid(),
});

/** Last organization-wide capacity declaration, as stored in provider_capacity_versions. */
export type PreviousGlobalCapacity = { availableUnits: number | null; leadTimeDays: number } | null;

export type QuickAvailabilityPayload =
  | { status: "ready"; availableUnits: number | null; leadTimeDays: number }
  | { status: "details_required" };

/**
 * One-click availability reuses the provider's last declared volume and lead time.
 * FULL and PAUSED carry their own fixed volume (0 / none). AVAILABLE and LIMITED
 * never invent a volume: without a usable previous declaration the full form is required.
 */
export function quickAvailabilityPayload(status: QuickAvailabilityStatus, previous: PreviousGlobalCapacity): QuickAvailabilityPayload {
  const leadTimeDays = previous?.leadTimeDays ?? 0;
  if (status === "FULL") return { status: "ready", availableUnits: 0, leadTimeDays };
  if (status === "PAUSED") return { status: "ready", availableUnits: null, leadTimeDays };
  if (!previous || previous.availableUnits === null || previous.availableUnits < 1) return { status: "details_required" };
  return { status: "ready", availableUnits: previous.availableUnits, leadTimeDays: previous.leadTimeDays };
}
