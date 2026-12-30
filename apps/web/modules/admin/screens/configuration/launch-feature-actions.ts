"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { LAUNCH_FEATURES } from "@/modules/shared/lib/launch-features";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

export type LaunchFeatureState = { status: "idle" | "success" | "denied" | "error" };

const input = z.object({ locale: z.enum(["fr", "ar"]), feature: z.enum(LAUNCH_FEATURES), open: z.enum(["true", "false"]), idempotencyKey: z.string().uuid() });

/** The database checks the role and the multi-factor requirement; this action only relays the decision. */
export async function setLaunchFeature(_: LaunchFeatureState, form: FormData): Promise<LaunchFeatureState> {
  const parsed = input.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error" };
  const client = await getSupabaseServerClient();
  const { error } = await client.rpc("set_launch_feature_v1", { p_feature: parsed.data.feature, p_open: parsed.data.open === "true", p_idempotency_key: parsed.data.idempotencyKey });
  if (error) return { status: error.code === "42501" ? "denied" : "error" };
  revalidatePath(`/${parsed.data.locale}`, "layout");
  return { status: "success" };
}
