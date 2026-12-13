import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Client-facing request states: 5 readable groups instead of 13 internal statuses. */
const GROUPS = [
  { id: "draft", fr: "Brouillon", ar: "مسودة", statuses: ["DRAFT", "INFORMATION_REQUIRED", "READY"] },
  { id: "consultation", fr: "En consultation", ar: "قيد الاستشارة", statuses: ["MATCHING", "RFQ_OPEN"] },
  { id: "offers", fr: "Offres reçues", ar: "عروض مستلمة", statuses: ["QUOTES_RECEIVED", "CLIENT_REVIEW", "PROVIDER_SELECTED", "CONTRACT_PENDING"] },
  { id: "contracted", fr: "Contractée", ar: "متعاقد عليها", statuses: ["CONTRACTED"] },
  { id: "closed", fr: "Close", ar: "مغلقة", statuses: ["CANCELLED", "EXPIRED", "NO_PROVIDER_AVAILABLE"] },
] as const;

export type ClientRequestStatusGroupId = (typeof GROUPS)[number]["id"];

export function clientRequestStatusGroups(locale: Locale): Array<{ id: ClientRequestStatusGroupId; label: string; statuses: readonly string[] }> {
  return GROUPS.map((group) => ({ id: group.id, label: group[locale], statuses: group.statuses }));
}

export function clientRequestStatusGroupOf(status: string): ClientRequestStatusGroupId | null {
  return GROUPS.find((group) => (group.statuses as readonly string[]).includes(status))?.id ?? null;
}

/** « Aucun prestataire disponible » n’est pas un statut de suivi : il est retiré de la liste de filtre client. */
const HIDDEN_FROM_FILTER: readonly string[] = ["NO_PROVIDER_AVAILABLE"];

export function clientRequestStatusFilterGroups(locale: Locale): Array<{ id: ClientRequestStatusGroupId; label: string; statuses: readonly string[] }> {
  return clientRequestStatusGroups(locale)
    .map((group) => ({ ...group, statuses: group.statuses.filter((status) => !HIDDEN_FROM_FILTER.includes(status)) }))
    .filter((group) => group.statuses.length > 0);
}
