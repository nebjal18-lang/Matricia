import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { MISSION_DONE, missionProgress } from "@/modules/provider/data/missions/progress";
import type { ProviderMissionDashboard } from "@/modules/provider/data/missions/model";
import type { ProviderQuoteDashboard, ProviderQuoteInvitation } from "@/modules/provider/data/quotes/model";
import { quoteStatusLabel } from "@/modules/provider/screens/devis/status-labels";
import { moroccoRegionLabel } from "@/modules/shared/lib/geo/morocco-regions";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type ProviderListRow = {
  id: string;
  title: string;
  scope: string;
  deadline?: string;
  status: string;
  next?: string;
  action: string;
  tone: "peach" | "sky" | "mint" | "violet";
  href: string;
  /** Missions only: deliverables still to hand over. */
  pendingDeliverables?: number;
};

function formatDeadline(iso: string, locale: Locale): string {
  return casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(iso));
}

function invitationTone(status: string, quoteStatus: string | null): "peach" | "sky" | "mint" | "violet" {
  if (["DECLINED", "WITHDRAWN", "SUSPENDED"].includes(status)) return "mint";
  if (quoteStatus === "SUBMITTED") return "sky";
  if (quoteStatus === "DRAFT" || quoteStatus === "REVISED") return "violet";
  if (status === "ACCEPTED") return "sky";
  return "peach";
}

export function consultationRowsFromInvitations(
  invitations: readonly ProviderQuoteInvitation[],
  locale: Locale,
  query: string,
): ProviderListRow[] {
  const ar = locale === "ar";
  return invitations.map((item) => {
    const quoteStatus = item.quote?.status ?? null;
    return {
      id: item.id,
      title: item.description,
      scope: moroccoRegionLabel(item.regionCode, locale),
      deadline: formatDeadline(item.deadline, locale),
      status: quoteStatusLabel(item.status, locale),
      action: ar ? "فتح الملف" : "Ouvrir le dossier",
      tone: invitationTone(item.status, quoteStatus),
      href: `/${locale}/sous-traitant/consultations/${item.id}${query}`,
    };
  });
}

/** Accepted requests that still need a quote from the provider: none yet, or one it can still edit. */
export function invitationsAwaitingQuote<T extends Pick<ProviderQuoteInvitation, "status" | "quote">>(invitations: readonly T[]): T[] {
  return invitations.filter((item) => item.status === "ACCEPTED" && (!item.quote || ["DRAFT", "IN_PROGRESS", "REVISED", "CLARIFICATION_REQUESTED"].includes(item.quote.status)));
}

export function quoteRowsFromInvitations(
  invitations: readonly ProviderQuoteInvitation[],
  locale: Locale,
  query: string,
): ProviderListRow[] {
  const ar = locale === "ar";
  return invitations.flatMap((item) => {
    if (!item.quote) return [];
    const status = item.quote.status;
    const href = status === "REVISED"
      ? `/${locale}/sous-traitant/devis/${item.quote.id}/revision${query}`
      : status === "DRAFT"
        ? `/${locale}/sous-traitant/devis/${item.quote.id}${query}`
        : `/${locale}/sous-traitant/devis/${item.quote.id}/apercu${query}`;
    const action = status === "DRAFT" ? (ar ? "استئناف" : "Reprendre") : status === "REVISED" ? (ar ? "فتح" : "Ouvrir") : (ar ? "عرض النسخة" : "Voir la version");
    const next = status === "DRAFT"
      ? (ar ? "إكمال البنود" : "Compléter les lignes")
      : status === "REVISED"
        ? (ar ? "مراجعة قبل الإرسال" : "Relire avant envoi")
        : status === "SUBMITTED"
          ? (ar ? "انتظار الرد" : "Attendre le retour")
          : "—";
    return [{
      id: item.quote.id,
      title: item.description,
      scope: moroccoRegionLabel(item.regionCode, locale),
      status: quoteStatusLabel(status, locale),
      next,
      action,
      tone: invitationTone(item.status, status),
      href,
    }];
  });
}


/** Mission name: the client request, else its first deliverable, else its start date. Never a position in the list. */
export function missionDisplayTitle(mission: Pick<ProviderMissionDashboard["missions"][number], "title" | "deliverables" | "startedAt">, locale: Locale): string {
  const ar = locale === "ar";
  const deliverable = mission.deliverables.find((item) => !item.retirement && item.label.trim())?.label.trim();
  return mission.title?.trim() || deliverable || (mission.startedAt ? `${ar ? "مهمة بتاريخ" : "Mission du"} ${formatDeadline(mission.startedAt, locale)}` : ar ? "مهمة" : "Mission");
}

/**
 * One row per mission: the mission name (never a milestone name), its next
 * milestone with due date, and the deliverables still to hand over.
 */
export function missionRowsFromDashboard(
  dashboard: ProviderMissionDashboard,
  locale: Locale,
  query: string,
): ProviderListRow[] {
  const ar = locale === "ar";
  return dashboard.missions.map((mission) => {
    const { nextMilestone, deliverablesToHandOver: pendingDeliverables } = missionProgress(mission);
    const title = missionDisplayTitle(mission, locale);
    const next = nextMilestone
      ? `${nextMilestone.title}${nextMilestone.dueAt ? ` · ${formatDeadline(nextMilestone.dueAt, locale)}` : ""}`
      : MISSION_DONE.has(mission.status) ? (ar ? "منتهية" : "Terminée") : (ar ? "لا مرحلة قادمة" : "Aucun jalon à venir");
    return {
      id: mission.id,
      title,
      scope: workflowStatusLabel(mission.status, locale),
      status: workflowStatusLabel(mission.status, locale),
      next,
      pendingDeliverables,
      action: pendingDeliverables > 0 ? (ar ? "تسليم منجز" : "Remettre un livrable") : (ar ? "فتح المهمة" : "Ouvrir la mission"),
      tone: MISSION_DONE.has(mission.status) ? "mint" : pendingDeliverables > 0 ? "peach" : "violet",
      href: `/${locale}/sous-traitant/missions/${mission.id}${pendingDeliverables > 0 ? "/livraison" : ""}${query}`,
    };
  });
}

export function filterListRows(rows: readonly ProviderListRow[], search: string): ProviderListRow[] {
  const needle = search.trim().toLocaleLowerCase();
  if (!needle) return [...rows];
  return rows.filter((row) => `${row.title} ${row.scope} ${row.status}`.toLocaleLowerCase().includes(needle));
}

export function providerSearchQuery(query: string, patch: Record<string, string | undefined>): string {
  const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  if (["q", "tab", "domain"].some(key => Object.hasOwn(patch, key) && (patch[key] ?? "") !== (params.get(key) ?? ""))) params.delete("page");
  for (const [key, value] of Object.entries(patch)) {
    if (!value) params.delete(key);
    else params.set(key, value);
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}

export function filterInvitationsByConsultTab(
  invitations: readonly ProviderQuoteInvitation[],
  tab: string | undefined,
): readonly ProviderQuoteInvitation[] {
  if (!tab || tab === "all") return invitations;
  if (tab === "answer") {
    return invitations.filter((item) => ["INVITED", "VIEWED"].includes(item.status) && (!item.quote || ["DRAFT", "IN_PROGRESS"].includes(item.quote.status)));
  }
  if (tab === "preparing") {
    return invitations.filter((item) => item.quote && ["DRAFT", "IN_PROGRESS", "CLARIFICATION_REQUESTED"].includes(item.quote.status));
  }
  if (tab === "done") {
    return invitations.filter((item) => ["DECLINED", "WITHDRAWN", "SUSPENDED"].includes(item.status) || Boolean(item.quote && ["SUBMITTED", "SELECTED", "REJECTED"].includes(item.quote.status)));
  }
  return invitations;
}

export function filterInvitationsByQuoteTab(
  invitations: readonly ProviderQuoteInvitation[],
  tab: string | undefined,
): readonly ProviderQuoteInvitation[] {
  const withQuote = invitations.filter((item) => item.quote);
  if (!tab || tab === "all") return withQuote;
  if (tab === "drafts") return withQuote.filter((item) => item.quote?.status === "DRAFT");
  if (tab === "submit") return withQuote.filter((item) => item.quote && ["DRAFT", "IN_PROGRESS"].includes(item.quote.status));
  if (tab === "submitted") return withQuote.filter((item) => item.quote?.status === "SUBMITTED");
  if (tab === "revise") return withQuote.filter((item) => item.quote && ["REVISED", "CLARIFICATION_REQUESTED"].includes(item.quote.status));
  if (tab === "finished") return withQuote.filter((item) => item.quote && ["SELECTED", "REJECTED", "WITHDRAWN"].includes(item.quote.status));
  return withQuote;
}

export type { ProviderQuoteDashboard };
