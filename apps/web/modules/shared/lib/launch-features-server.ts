import { cache } from "react";
import { z } from "zod";
import { LAUNCH_FEATURES, openLaunchFeatures, requestLaunchFeatures } from "./launch-features";
import { getSupabaseServerClient } from "./supabase/server";

const settingsSchema = z.record(z.string(), z.boolean());

/** Deployment setting overridden by the administration's decisions. Also used by the synchronous checks of this request. */
export const loadLaunchFeatureEnv = cache(async (): Promise<Record<string, string>> => {
  const open = new Set(openLaunchFeatures(process.env));
  try {
    const client = await getSupabaseServerClient();
    const { data, error } = await client.rpc("get_launch_feature_settings_v1");
    const settings = settingsSchema.safeParse(data);
    if (!error && settings.success) {
      for (const feature of LAUNCH_FEATURES) {
        if (settings.data[feature] === true) open.add(feature);
        if (settings.data[feature] === false) open.delete(feature);
      }
    }
  } catch (error) {
    // Next.js control errors (dynamic rendering, redirects) carry a digest and must keep propagating.
    if (error instanceof Error && "digest" in error) throw error;
    // Unreadable settings keep the deployment setting: by default everything stays frozen.
  }
  const env = { MATRICIA_OPEN_FEATURES: [...open].join(",") };
  requestLaunchFeatures().env = env;
  return env;
});
