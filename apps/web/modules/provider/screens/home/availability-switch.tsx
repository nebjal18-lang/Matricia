"use client";
import Link from "@/modules/shared/ui/intent-link";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { quickAvailabilityStatuses, type QuickAvailabilityStatus } from "@/modules/provider/data/availability/quick";
import { setProviderAvailability, type QuickAvailabilityState } from "./availability-action";

const idle: QuickAvailabilityState = { status: "idle" };

const labels: Record<Locale, Record<QuickAvailabilityStatus, string>> = {
  fr: { AVAILABLE: "Disponible", LIMITED: "Limité", FULL: "Complet", PAUSED: "En pause" },
  ar: { AVAILABLE: "متاح", LIMITED: "محدود", FULL: "مكتمل", PAUSED: "متوقف مؤقتا" },
};

const help: Record<Locale, Record<QuickAvailabilityStatus, string>> = {
  fr: { AVAILABLE: "Vous recevez les nouvelles demandes.", LIMITED: "Vous recevez moins de demandes.", FULL: "Vous ne recevez plus de nouvelles demandes.", PAUSED: "Vous ne recevez plus de demandes jusqu’à votre retour." },
  ar: { AVAILABLE: "تتلقون الطلبات الجديدة.", LIMITED: "تتلقون طلبات أقل.", FULL: "لم تعودوا تتلقون طلبات جديدة.", PAUSED: "لا تتلقون طلبات إلى حين عودتكم." },
};

function isQuickStatus(value: string | null | undefined): value is QuickAvailabilityStatus {
  return (quickAvailabilityStatuses as readonly string[]).includes(value ?? "");
}

export function AvailabilitySwitch({ locale, organizationId, current, detailsHref, idempotencyKey }: {
  locale: Locale;
  organizationId: string;
  current: string | null;
  detailsHref: string;
  idempotencyKey: string;
}) {
  const router = useRouter();
  const ar = locale === "ar";
  const [state, action, pending] = useActionState(setProviderAvailability, idle);
  const [key, setKey] = useState(idempotencyKey);
  const active = state.status === "success" && isQuickStatus(state.capacityStatus) ? state.capacityStatus : isQuickStatus(current) ? current : null;

  useEffect(() => {
    if (pending || state.status !== "success") return;
    const timer = window.setTimeout(() => { setKey(crypto.randomUUID()); router.refresh(); }, 0);
    return () => window.clearTimeout(timer);
  }, [pending, router, state.status]);

  const error = state.status !== "error" ? null
    : state.reason === "DETAILS_REQUIRED" ? (ar ? "حددوا أولا حجم عملكم وآجالكم في صفحة التوفر." : "Indiquez d’abord votre volume et vos délais dans la page de disponibilité.")
    : state.reason === "FORBIDDEN" ? (ar ? "دوركم لا يسمح بتغيير التوفر." : "Votre rôle ne permet pas de changer la disponibilité.")
    : state.reason === "CONFLICT" ? (ar ? "تم تغيير التوفر في الوقت نفسه. أعيدوا المحاولة." : "La disponibilité a changé en même temps. Réessayez.")
    : (ar ? "تعذر حفظ التوفر. أعيدوا المحاولة." : "La disponibilité n’a pas pu être enregistrée. Réessayez.");

  return (
    <form action={action} className="provider-availability-switch" aria-label={ar ? "توفري" : "Ma disponibilité"}>
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={key} />
      <span id="provider-availability-label">{ar ? "أنا:" : "Je suis :"}</span>
      <div role="group" aria-labelledby="provider-availability-label" className="provider-availability-options">
        {quickAvailabilityStatuses.map((status) => (
          <button
            key={status}
            type="submit"
            name="capacityStatus"
            value={status}
            aria-pressed={active === status}
            data-status={status}
            disabled={pending}
            className="provider-availability-option"
          >
            {labels[locale][status]}
          </button>
        ))}
      </div>
      <p className="provider-availability-help" role={error ? "alert" : "status"} aria-live="polite">
        {error ?? (pending ? (ar ? "جار الحفظ…" : "Enregistrement…") : active ? help[locale][active] : (ar ? "اختاروا توفركم." : "Choisissez votre disponibilité."))}
        {error && state.status === "error" && state.reason === "DETAILS_REQUIRED" ? <> <Link href={detailsHref} className="client-text-link">{ar ? "صفحة التوفر" : "Page de disponibilité"}</Link></> : null}
      </p>
    </form>
  );
}
