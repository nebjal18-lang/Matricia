"use server";

import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { quickAvailabilityInputSchema, quickAvailabilityPayload } from "@/modules/provider/data/availability/quick";

export type QuickAvailabilityState =
  | { status: "idle" }
  | { status: "success"; capacityStatus: string }
  | { status: "error"; reason: "VALIDATION" | "UNAUTHENTICATED" | "FORBIDDEN" | "CONFLICT" | "DETAILS_REQUIRED" | "FAILED" };

const previousSchema = z.object({ available_units: z.number().int().nullable(), lead_time_days: z.number().int() }).nullable();
const outcomeSchema = z.object({ outcome: z.literal("PROVIDER_CAPACITY_DECLARED"), capacity_status: z.string() }).passthrough();
const text = (data: FormData, key: string) => String(data.get(key) ?? "");

export async function setProviderAvailability(_: QuickAvailabilityState, data: FormData): Promise<QuickAvailabilityState> {
  const locale = text(data, "locale");
  if (!isLocale(locale)) return { status: "error", reason: "VALIDATION" };
  const parsed = quickAvailabilityInputSchema.safeParse({
    organizationId: text(data, "organizationId"),
    capacityStatus: text(data, "capacityStatus"),
    idempotencyKey: text(data, "idempotencyKey"),
  });
  if (!parsed.success) return { status: "error", reason: "VALIDATION" };
  const input = parsed.data;
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return { status: "error", reason: "UNAUTHENTICATED" };

  const previousRead = await client
    .from("provider_capacity_versions")
    .select("available_units,lead_time_days")
    .eq("provider_organization_id", input.organizationId)
    .is("service_id", null)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (previousRead.error) return { status: "error", reason: previousRead.error.code === "42501" ? "FORBIDDEN" : "FAILED" };
  const previous = previousSchema.safeParse(previousRead.data ?? null);
  if (!previous.success) return { status: "error", reason: "FAILED" };
  const payload = quickAvailabilityPayload(input.capacityStatus, previous.data
    ? { availableUnits: previous.data.available_units, leadTimeDays: previous.data.lead_time_days }
    : null);
  if (payload.status === "details_required") return { status: "error", reason: "DETAILS_REQUIRED" };

  const result = await client.rpc("declare_provider_capacity", {
    p_provider_organization_id: input.organizationId,
    p_service_id: null,
    p_capacity_status: input.capacityStatus,
    p_available_units: payload.availableUnits,
    p_lead_time_days: payload.leadTimeDays,
    p_reason: locale === "ar" ? "تغيير سريع للتوفر من لوحة القيادة" : "Changement rapide de disponibilité depuis l’accueil",
    p_idempotency_key: input.idempotencyKey,
  });
  if (result.error) {
    if (result.error.code === "42501") return { status: "error", reason: "FORBIDDEN" };
    if (result.error.code === "40001" || result.error.code === "23505" || result.error.message?.includes("IDEMPOTENCY")) return { status: "error", reason: "CONFLICT" };
    return { status: "error", reason: "FAILED" };
  }
  const outcome = outcomeSchema.safeParse(result.data);
  return outcome.success ? { status: "success", capacityStatus: outcome.data.capacity_status } : { status: "error", reason: "FAILED" };
}
