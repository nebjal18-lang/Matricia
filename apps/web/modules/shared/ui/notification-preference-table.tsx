"use client";

import Link from "@/modules/shared/ui/intent-link";
import { useRouter } from "next/navigation";
import { useId,useState,useTransition } from "react";
import { saveNotificationPreference,type NotificationActionState } from "@/app/[locale]/notifications/actions";
import type { NotificationMessages } from "@/app/[locale]/notifications/messages";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { NotificationDashboard } from "@/modules/shared/lib/notifications/model";
import { changedPreferences,preferenceRhythm,rhythmFields,type PreferenceChannel,type PreferenceRhythm } from "@/modules/shared/lib/notifications/preference-rhythm";

const channels: readonly PreferenceChannel[] = ["IN_APP", "EMAIL"];
const rhythms: readonly PreferenceRhythm[] = ["IMMEDIATE", "DAILY", "WEEKLY", "DISABLED"];

type FailureReason = Extract<NotificationActionState, { status: "error" }>["reason"];

/** One row per category, one rhythm per channel, a single save for every change. */
export function NotificationPreferenceTable({
  organizationId,
  categories,
  preferences,
  locale,
  m,
  returnPath,
}: {
  organizationId: string;
  categories: NotificationDashboard["categories"];
  preferences: NotificationDashboard["preferences"];
  locale: Locale;
  m: NotificationMessages;
  /** Page to come back to after signing in again. */
  returnPath: string;
}) {
  const id = useId();
  const router = useRouter();
  const [edits, setEdits] = useState<Record<string, PreferenceRhythm>>({});
  const [result, setResult] = useState<"idle" | "success" | FailureReason>("idle");
  const [pending, startTransition] = useTransition();
  const ar = locale === "ar";
  const changes = changedPreferences(categories, preferences, edits);
  const rhythmLabel: Record<PreferenceRhythm, string> = {
    IMMEDIATE: m.immediate,
    DAILY: `${m.digest} · ${m.daily}`,
    WEEKLY: `${m.digest} · ${m.weekly}`,
    DISABLED: m.disabled,
  };
  const channelLabel: Record<PreferenceChannel, string> = { IN_APP: m.channelInApp, EMAIL: m.channelEmail };

  const save = () => startTransition(async () => {
    const saved: string[] = [];
    let failure: FailureReason | null = null;
    for (const change of changes) {
      const form = new FormData();
      const fields = rhythmFields(change.rhythm);
      form.set("organizationId", organizationId);
      form.set("categoryCode", change.categoryCode);
      form.set("channel", change.channel);
      form.set("deliveryMode", fields.deliveryMode);
      form.set("digestFrequency", fields.digestFrequency);
      form.set("uiLocale", locale);
      form.set("notificationLocale", change.current?.locale ?? (ar ? "ar-MA" : "fr-MA"));
      form.set("expectedRowVersion", String(change.current?.row_version ?? 0));
      form.set("idempotencyKey", crypto.randomUUID());
      const state = await saveNotificationPreference({ status: "idle" }, form);
      if (state.status === "error") { failure = state.reason; break; }
      saved.push(change.key);
    }
    // Reload the saved row versions together with the local reset, so no old value flashes back.
    startTransition(() => {
      setResult(failure ?? "success");
      setEdits((previous) => Object.fromEntries(Object.entries(previous).filter(([key]) => !saved.includes(key))));
      router.refresh();
    });
  });

  const failureText = result === "idle" || result === "success" ? null
    : result === "VALIDATION" ? m.validation
      : result === "UNAUTHENTICATED" ? m.reauthenticate
        : result === "MFA_REQUIRED" ? m.mfaRequired
          : result === "FORBIDDEN" ? m.forbidden
            : result === "CONFLICT" ? m.conflict
              : m.failed;
  const next = `${returnPath}?${new URLSearchParams({ organizationId })}`;

  return (
    <form className="provider-preferences" data-organization-id={organizationId} onSubmit={(event) => { event.preventDefault(); if (changes.length > 0) save(); }}>
      <table className="client-space-table provider-stack-table">
        <thead>
          <tr>
            <th scope="col">{ar ? "الإشعار" : "Notification"}</th>
            {channels.map((channel) => <th scope="col" key={channel}>{channelLabel[channel]}</th>)}
          </tr>
        </thead>
        <tbody>
          {categories.map((category) => (
            <tr key={category.code}>
              <th scope="row">{category.label}</th>
              {channels.map((channel) => {
                const key = `${category.code}:${channel}`;
                const current = preferences.find((item) => item.category_code === category.code && item.channel === channel);
                return (
                  <td key={channel} data-label={channelLabel[channel]}>
                    {category.mandatory ? (
                      <span>{ar ? "فوري دائما" : "Toujours immédiat"}</span>
                    ) : (
                      <select
                        id={`${id}-${key}`}
                        aria-label={`${category.label} · ${channelLabel[channel]}`}
                        value={edits[key] ?? preferenceRhythm(current)}
                        disabled={pending}
                        onChange={(event) => { setResult("idle"); setEdits({ ...edits, [key]: event.target.value as PreferenceRhythm }); }}
                      >
                        {rhythms.map((rhythm) => <option key={rhythm} value={rhythm}>{rhythmLabel[rhythm]}</option>)}
                      </select>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {categories.some((category) => category.mandatory) ? <p className="client-access-note">{ar ? "الإشعارات الفورية دائما تحمي معلومات حرجة: لا يمكن تعطيلها." : "Les notifications toujours immédiates protègent une information critique : elles ne se désactivent pas."}</p> : null}
      <div className="provider-preferences-save">
        <button type="submit" className="client-cta" disabled={pending || changes.length === 0}>{pending ? m.pending : m.save}</button>
        <p role={failureText ? "alert" : "status"} aria-live="polite">
          {failureText ?? (result === "success" && changes.length === 0 ? (ar ? "تم حفظ التفضيلات." : "Préférences enregistrées.") : changes.length > 0 ? (ar ? `تغييرات غير محفوظة: ${changes.length}` : `${changes.length} modification${changes.length > 1 ? "s" : ""} non enregistrée${changes.length > 1 ? "s" : ""}`) : "")}
          {result === "UNAUTHENTICATED" ? <> <Link href={connexionHref(locale, { next })}>{m.signIn}</Link></> : null}
          {result === "MFA_REQUIRED" ? <> <Link href={`/${locale}/securite/compte?${new URLSearchParams({ next })}`}>{m.configureMfa}</Link></> : null}
        </p>
      </div>
    </form>
  );
}
