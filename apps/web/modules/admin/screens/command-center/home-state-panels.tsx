import Link from "next/link";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { adminGlobalStateCopy, type AdminGlobalState, type LaunchReadiness } from "@/modules/admin/data/command-center/home-state";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export function AdminStateBand({ state, locale }: { state: AdminGlobalState; locale: Locale }) {
  const copy = adminGlobalStateCopy(state, locale);
  return (
    <section className="admin-state-band" data-tone={copy.tone} aria-label={locale === "ar" ? "حالة المنصة" : "État de la plateforme"}>
      <strong>{copy.label}</strong>
      <span>{copy.detail}</span>
    </section>
  );
}

export function AdminLaunchReadiness({ readiness, locale }: { readiness: LaunchReadiness; locale: Locale }) {
  const fr = locale !== "ar";
  const title = readiness.ready
    ? (fr ? "Prêt à lancer : tout est réglé" : "جاهز للإطلاق: كل شيء مضبوط")
    : (fr ? "Prêt à lancer ?" : "جاهز للإطلاق؟");
  return (
    <details className="client-card admin-launch-readiness p-4" open={!readiness.ready}>
      <summary className="min-h-11 cursor-pointer font-semibold">
        {title}{" "}
        <span className="text-sm font-normal">
          {fr ? `${readiness.done} réglage(s) sur ${readiness.total}` : `${readiness.done} من ${readiness.total} إعدادات`}
        </span>
      </summary>
      <progress className="admin-launch-progress mt-3 w-full" max={readiness.total} value={readiness.done} aria-label={fr ? "Avancement de la mise en place" : "تقدم الإعداد"} />
      <ul className="mt-4 grid gap-3">
        {readiness.items.map((item) => (
          <li key={item.id} className="admin-launch-item" data-done={item.done ? "true" : "false"}>
            {item.done ? <CheckCircle2 aria-hidden className="size-5" /> : <CircleAlert aria-hidden className="size-5" />}
            <div>
              <p className="font-semibold">
                {item.label}
                <span className="sr-only">{item.done ? (fr ? " : fait" : ": منجز") : (fr ? " : à régler" : ": يجب ضبطه")}</span>
              </p>
              <p className="text-sm">{item.detail}</p>
            </div>
            {item.done ? null : (
              <Link href={item.href} className="admin-launch-action" aria-label={`${fr ? "Régler" : "ضبط"} : ${item.label}`}>{fr ? "Régler" : "ضبط"}</Link>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
