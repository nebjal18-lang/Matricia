import { catalogStatusLabel,catalogStatusTone } from "@/modules/franchise/data/library/workspace-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export function StatusChip({ status, locale }: { status: string; locale: Locale }) {
  return (
    <em className="client-status-chip" data-tone={catalogStatusTone(status)}>
      {catalogStatusLabel(status, locale)}
    </em>
  );
}
