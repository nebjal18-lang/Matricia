import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { AdminWorkItem } from "./model";

/** Vues filtrées de la file du jour : Exceptions (ADM-038) et Signalements d’abus (ADM-039). */
export type WorkKindFilter = "exceptions" | "signalements";

export function parseWorkKindFilter(value: string | undefined): WorkKindFilter | null {
  return value === "exceptions" || value === "signalements" ? value : null;
}

export function filterWorkItemsByKind(items: AdminWorkItem[], filter: WorkKindFilter): AdminWorkItem[] {
  if (filter === "exceptions") return items.filter((item) => item.sourceKind === "EXCEPTION");
  return items.filter((item) => item.sourceKind === "RISK_FLAG");
}

export function workKindFilterLabel(filter: WorkKindFilter, locale: Locale): string {
  const fr = locale !== "ar";
  if (filter === "exceptions") {
    return fr
      ? "Vue filtrée : dossiers hors procédure normale, à revoir par une personne."
      : "عرض مصفّى: ملفات خارج المسطرة العادية تتطلب مراجعة بشرية.";
  }
  return fr
    ? "Vue filtrée : signalements d’abus potentiels. Aucun signalement ne sanctionne seul ; la décision reste humaine."
    : "عرض مصفّى: إشارات إساءة استخدام محتملة. لا تؤدي أي إشارة إلى عقوبة تلقائية؛ القرار بشري.";
}
