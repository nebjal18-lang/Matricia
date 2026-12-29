import type { DiagnosticDetail } from "@/modules/shared/lib/diagnostics-opportunities/model";
import { clientHref, publishedFindingText } from "@/modules/client/screens/diagnostics/journey";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type DiagnosticPriority = {
  id: string;
  title: string;
  /** Published explanation; null when the rule carries none. */
  finding: string | null;
  severity: string | null;
  blocking: boolean;
  /** Recommended action; null when no recommendation is published for this finding. */
  action: string | null;
  why: string | null;
  cta: "plan" | "need" | "request";
  href: string;
};

type Detail = Pick<DiagnosticDetail, "id" | "anomalies" | "recommendations" | "opportunities">;

const SEVERITY_RANK: Record<string, number> = { CRITICAL: 0, HIGH: 1, WARNING: 2, UNKNOWN: 3 };

/** Findings the client still has to deal with: information, ignored and resolved ones are left out. */
export function openFindings(detail: Pick<Detail, "anomalies">) {
  return detail.anomalies.filter((item) => item.status === "OPEN" && item.severity !== "INFO");
}

/** One entry per open finding, highest published priority first, then most serious first. */
export function toDiagnosticPriorities(detail: Detail, locale: Locale, query: string): DiagnosticPriority[] {
  const text = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const ordered = [...detail.recommendations].sort((a, b) => (b.priority ?? -1) - (a.priority ?? -1) || a.id.localeCompare(b.id));
  const entry = (finding: Detail["anomalies"][number] | null, recommendation: Detail["recommendations"][number] | null) => {
    const title = finding ? text(finding.titleFr, finding.titleAr) : text(recommendation!.titleFr, recommendation!.titleAr);
    const opportunity = detail.opportunities.find((item) => (recommendation && item.recommendationId === recommendation.id) || (finding && item.anomalyId === finding.id)) ?? null;
    const requestId = opportunity?.serviceRequestId ?? null;
    const cta = requestId ? "request" as const : opportunity && opportunity.status !== "CLOSED" ? "need" as const : "plan" as const;
    const priority: DiagnosticPriority = {
      id: finding?.id ?? recommendation!.id,
      title,
      finding: finding ? publishedFindingText(finding, locale).trim() || null : null,
      severity: finding?.severity ?? null,
      blocking: finding?.blocking ?? false,
      action: recommendation && finding ? text(recommendation.titleFr, recommendation.titleAr) : null,
      why: recommendation ? text(recommendation.textFr, recommendation.textAr).trim() || null : null,
      cta,
      href: cta === "request"
        ? clientHref(`/${locale}/client/demandes/${requestId}`, query)
        : cta === "need"
          ? clientHref(`/${locale}/client/diagnostics/besoin`, query, { runId: detail.id, priority: title })
          : clientHref(`/${locale}/client/diagnostics/${detail.id}`, query, finding ? { anomalyId: finding.id } : undefined),
    };
    return { priority, weight: recommendation?.priority ?? -1, rank: finding ? SEVERITY_RANK[finding.severity] ?? 3 : 4 };
  };
  const findings = openFindings(detail);
  return [
    ...findings.map((finding) => entry(finding, ordered.find((item) => item.anomalyId === finding.id) ?? null)),
    ...ordered.filter((item) => item.anomalyId === null).map((item) => entry(null, item)),
  ]
    .sort((a, b) => b.weight - a.weight || a.rank - b.rank || a.priority.id.localeCompare(b.priority.id))
    .map((item) => item.priority);
}

/** « 72 » or « 72,5 »: the stored score never loses a decimal, only useless zeros. */
export function scoreLabel(score: string, locale: Locale) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-MA" : "fr-MA", { maximumFractionDigits: 2 }).format(Number(score));
}
