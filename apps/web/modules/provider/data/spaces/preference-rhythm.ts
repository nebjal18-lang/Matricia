import type { NotificationDashboard } from "@/modules/shared/lib/notifications/model";

export type PreferenceChannel = "IN_APP" | "EMAIL";
/** One choice per channel: delivery mode and digest frequency merged into a single rhythm. */
export type PreferenceRhythm = "IMMEDIATE" | "DAILY" | "WEEKLY" | "DISABLED";
type StoredPreference = NotificationDashboard["preferences"][number];

export type PreferenceChange = {
  key: string;
  categoryCode: string;
  channel: PreferenceChannel;
  rhythm: PreferenceRhythm;
  current: StoredPreference | undefined;
};

export function preferenceRhythm(current: Pick<StoredPreference, "delivery_mode" | "digest_frequency"> | undefined): PreferenceRhythm {
  if (!current || current.delivery_mode === "IMMEDIATE") return "IMMEDIATE";
  if (current.delivery_mode === "DISABLED") return "DISABLED";
  return current.digest_frequency === "WEEKLY" ? "WEEKLY" : "DAILY";
}

export function rhythmFields(rhythm: PreferenceRhythm): { deliveryMode: "IMMEDIATE" | "DIGEST" | "DISABLED"; digestFrequency: "" | "DAILY" | "WEEKLY" } {
  return rhythm === "DAILY" || rhythm === "WEEKLY"
    ? { deliveryMode: "DIGEST", digestFrequency: rhythm }
    : { deliveryMode: rhythm, digestFrequency: "" };
}

/** Only what really differs from the stored value is sent; mandatory categories never change. */
export function changedPreferences(
  categories: NotificationDashboard["categories"],
  preferences: NotificationDashboard["preferences"],
  edits: Readonly<Record<string, PreferenceRhythm>>,
): PreferenceChange[] {
  return categories.filter((category) => !category.mandatory).flatMap((category) => (["IN_APP", "EMAIL"] as const).flatMap((channel) => {
    const key = `${category.code}:${channel}`;
    const rhythm = edits[key];
    const current = preferences.find((item) => item.category_code === category.code && item.channel === channel);
    return rhythm && rhythm !== preferenceRhythm(current) ? [{ key, categoryCode: category.code, channel, rhythm, current }] : [];
  }));
}
