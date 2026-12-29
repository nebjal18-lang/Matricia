import { clientRequestStatusGroupOf } from "@/modules/client/data/rfq/status-groups";
import type { ClientRequestSummary } from "@/modules/client/data/rfq/model";
import { splitProjectTitle } from "@/modules/client/data/home/view-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";

export type RequestTone = "violet" | "sky" | "mint" | "peach" | "neutral";
export type RequestRow = {
  id: string;
  title: string;
  detail?: string | null;
  status: string;
  last: string;
  next: string;
  href: string;
  tone: RequestTone;
  /** What the client is expected to do: drives the counters above the table. */
  todo?: "complete" | "compare" | null;
};

const NEXT = {
  fr: { complete: "Compléter la demande", wait: "Attendre les offres", compare: "Comparer les offres", contract: "Finaliser le contrat", follow: "Suivre le projet", none: "Aucune action" },
  ar: { complete: "استكمال الطلب", wait: "انتظار العروض", compare: "مقارنة العروض", contract: "إتمام العقد", follow: "متابعة المشروع", none: "لا إجراء مطلوب" },
} as const;

type RequestInput = Pick<ClientRequestSummary, "id" | "status" | "description" | "createdAt" | "quoteCount">;

function requestStep(request: RequestInput): { next: keyof (typeof NEXT)["fr"]; tone: RequestTone } {
  if (request.status === "INFORMATION_REQUIRED") return { next: "complete", tone: "peach" };
  if (request.status === "PROVIDER_SELECTED" || request.status === "CONTRACT_PENDING") return { next: "contract", tone: "violet" };
  switch (clientRequestStatusGroupOf(request.status)) {
    case "draft": return { next: "complete", tone: "violet" };
    case "offers": return { next: request.quoteCount > 0 ? "compare" : "wait", tone: "mint" };
    case "consultation": return request.quoteCount > 0 ? { next: "compare", tone: "mint" } : { next: "wait", tone: "sky" };
    case "contracted": return { next: "follow", tone: "mint" };
    default: return { next: "none", tone: "neutral" };
  }
}

export function buildRequestRow(request: RequestInput, options: { locale: Locale; query: string; statusLabel: string }): RequestRow {
  const { next, tone } = requestStep(request);
  const { title, detail } = splitProjectTitle(request.description);
  return {
    id: request.id,
    title,
    detail,
    status: options.statusLabel,
    last: casablancaDateFormat(options.locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(request.createdAt)),
    next: NEXT[options.locale][next],
    href: `/${options.locale}/client/demandes/${request.id}${options.query}`,
    tone,
    todo: next === "complete" || next === "compare" ? next : null,
  };
}

/** The comparison opens on the first request that really has offers, never on an arbitrary one. */
export function requestCompareHref(rows: readonly RequestRow[], locale: Locale, query: string): string | null {
  const row = rows.find((item) => item.todo === "compare");
  return row ? `/${locale}/client/demandes/${row.id}/offres${query}` : null;
}
