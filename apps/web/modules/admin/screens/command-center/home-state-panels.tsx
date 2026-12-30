import { adminGlobalStateCopy, type AdminGlobalState } from "@/modules/admin/data/command-center/home-state";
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
