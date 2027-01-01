import type { DiagnosticDetail } from "./model";

/** Published title of a proposed solution, else the name of its service. Null when neither is known. */
export function publishedOpportunityTitle(item: DiagnosticDetail["opportunities"][number], locale: "fr" | "ar"): string | null {
  const metadata = item.knownData.published_opportunity;
  const title = metadata && typeof metadata === "object" && !Array.isArray(metadata) ? (metadata as Record<string, unknown>)[locale === "fr" ? "title_fr" : "title_ar"] : null;
  return typeof title === "string" && title.trim() ? title : (locale === "ar" ? item.serviceNameAr : item.serviceNameFr);
}
