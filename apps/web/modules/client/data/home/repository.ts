import { createServerClientRfqRepository } from "@/modules/client/data/rfq/server-repository";
import { loadClientHomeMissionSummary } from "@/modules/shared/lib/contracts-missions/home-summary";
import type { QuoteComparison } from "@/modules/client/data/rfq/model";
import {
  clientJourneySteps,
  computeClientHomeCounts,
  pickFeaturedRequest,
  resolveClientHomeStage,
  toClientHomeInsights,
  type ClientFeaturedProject,
  type ClientHomeComparison,
  type ClientHomeCounts,
  type ClientHomeInsights,
  type ClientHomeStage,
} from "./view-model";
import type { UserActionItem } from "@/modules/shared/lib/action-center/model";
import { loadClientHomeSnapshotRpc } from "./snapshot-rpc";
import { organizationDisplayLabel } from "@/modules/shared/lib/directory-presentation";

export type ClientHomeSnapshot =
  | {
      status: "success";
      stage: ClientHomeStage;
      counts: ClientHomeCounts;
      lastRequestId: string | null;
      organizationName: string | null;
      featuredProject: ClientFeaturedProject | null;
      comparison: ClientHomeComparison | null;
      insights: ClientHomeInsights;
      partialSources?: Array<{ source: "requests" | "missions"; reason: "FORBIDDEN" | "UNAVAILABLE" }>;
    }
  | { status: "error"; reason: "UNAUTHENTICATED" | "FORBIDDEN" | "UNAVAILABLE"; counts: ClientHomeCounts; insights: ClientHomeInsights };

const emptyInsights: ClientHomeInsights = {
  documentsToReview: null,
  nextMilestoneTitle: null,
  nextMilestoneDue: null,
  messagesToHandle: null,
};

function emptyUnavailableCounts(): ClientHomeCounts {
  return {
    openRequests: null,
    quotesToReview: null,
    activeMissions: null,
    pendingDecisions: null,
    upcomingDue: null,
  };
}

export async function loadClientHomeSnapshot(input: {
  organizationId: string | null;
  locale: "fr" | "ar";
  actionItems: readonly UserActionItem[];
  now: string;
  isTeamLead: boolean;
  /** When false, skip the quote comparison RPC on the home path (default). */
  includeComparison?: boolean;
}): Promise<ClientHomeSnapshot> {
  if (!input.organizationId) {
    return {
      status: "success",
      stage: "new",
      counts: computeClientHomeCounts({ actionItems: input.actionItems, now: input.now, requests: [], missions: [], contracts: [] }),
      lastRequestId: null,
      organizationName: null,
      featuredProject: null,
      comparison: null,
      insights: toClientHomeInsights({ actionItems: input.actionItems, milestones: [], now: input.now }),
    };
  }

  const rpc = await loadClientHomeSnapshotRpc(input.organizationId, input.locale);
  if (rpc.status === "error" && rpc.reason === "UNAUTHENTICATED") {
    return { status: "error", reason: "UNAUTHENTICATED", counts: emptyUnavailableCounts(), insights: emptyInsights };
  }
  // FORBIDDEN on the aggregate RPC must not short-circuit the dashboard: fall back to
  // exhaustive tenant readers so members with a subset of client roles still see their data.
  if (rpc.status === "success") {
    const actionPending = input.actionItems.filter((item) => item.requiresHumanReview || item.kind === "APPROVAL").length;
    const actionUpcoming = input.actionItems.filter((item) => item.dueAt && Date.parse(item.dueAt) >= Date.parse(input.now) && Date.parse(item.dueAt) <= Date.parse(input.now) + 7 * 86_400_000).length;
    const featured = rpc.value.featured;
    const featuredProject: ClientFeaturedProject | null = featured
      ? {
          requestId: featured.id,
          title: featured.description,
          status: featured.status,
          createdAt: featured.created_at,
          quoteCount: featured.quote_count,
          href: `/${input.locale}/client/demandes/${featured.id}`,
          steps: clientJourneySteps(featured.status),
        }
      : null;
    return {
      status: "success",
      stage: resolveClientHomeStage({
        hasOrganization: true,
        openRequests: rpc.value.open_requests,
        activeMissions: rpc.value.active_missions,
        isTeamLead: input.isTeamLead,
      }),
      counts: {
        openRequests: rpc.value.open_requests,
        quotesToReview: rpc.value.quotes_to_review,
        activeMissions: rpc.value.active_missions,
        pendingDecisions: rpc.value.pending_decisions + actionPending,
        upcomingDue: rpc.value.upcoming_due + actionUpcoming,
      },
      lastRequestId: featured?.id ?? null,
      organizationName: rpc.value.organization_name ? organizationDisplayLabel(rpc.value.organization_name, input.locale) : null,
      featuredProject,
      comparison: null,
      insights: toClientHomeInsights({
        actionItems: input.actionItems,
        milestones: rpc.value.next_milestone
          ? [{ title: rpc.value.next_milestone.title, status: "PENDING", dueAt: rpc.value.next_milestone.due_at }]
          : [],
        now: input.now,
      }),
    };
  }

  // Fallback when the aggregate RPC is not yet applied or temporarily unavailable.
  return loadClientHomeSnapshotLegacy(input);
}

async function loadClientHomeSnapshotLegacy(input: {
  organizationId: string | null;
  locale: "fr" | "ar";
  actionItems: readonly UserActionItem[];
  now: string;
  isTeamLead: boolean;
  includeComparison?: boolean;
}): Promise<ClientHomeSnapshot> {
  const emptyUnavailable = emptyUnavailableCounts();
  if (!input.organizationId) {
    return {
      status: "success",
      stage: "new",
      counts: computeClientHomeCounts({ actionItems: input.actionItems, now: input.now, requests: [], missions: [], contracts: [] }),
      lastRequestId: null,
      organizationName: null,
      featuredProject: null,
      comparison: null,
      insights: toClientHomeInsights({ actionItems: input.actionItems, milestones: [], now: input.now }),
    };
  }

  try {
    const repo = await createServerClientRfqRepository({ organizationId: input.organizationId, allForOrganization: true });
    const [rfq, missions] = await Promise.all([repo.list(), loadClientHomeMissionSummary(input.locale, input.organizationId)]);

    if ((rfq.status === "error" && rfq.reason === "UNAUTHENTICATED") || (missions.status === "error" && missions.reason === "UNAUTHENTICATED")) {
      return { status: "error", reason: "UNAUTHENTICATED", counts: emptyUnavailable, insights: emptyInsights };
    }

    const partialSources: Array<{ source: "requests" | "missions"; reason: "FORBIDDEN" | "UNAVAILABLE" }> = [];
    if (rfq.status === "error") partialSources.push({ source: "requests", reason: ["FORBIDDEN", "NO_CLIENT_ORGANIZATION", "ORGANIZATION_SELECTION_REQUIRED"].includes(rfq.reason) ? "FORBIDDEN" : "UNAVAILABLE" });
    if (missions.status === "error") partialSources.push({ source: "missions", reason: ["FORBIDDEN_ORGANIZATION", "NO_CLIENT_ORGANIZATION", "ORGANIZATION_SELECTION_REQUIRED"].includes(missions.reason) ? "FORBIDDEN" : "UNAVAILABLE" });
    if (partialSources.length === 2) return { status: "error", reason: partialSources.every((item) => item.reason === "FORBIDDEN") ? "FORBIDDEN" : "UNAVAILABLE", counts: emptyUnavailable, insights: emptyInsights };
    const missionDashboard = missions.status === "success" ? missions : null;
    const orgRequests = rfq.status === "success" ? rfq.value.requests.filter((item) => item.organizationId === input.organizationId) : [];
    const counts = computeClientHomeCounts({
      requests: orgRequests.map((item) => ({ status: item.status, quoteCount: item.quoteCount })),
      missions: (missionDashboard?.missions ?? []).map((mission) => ({
        status: mission.status,
        milestones: mission.milestones.map((item) => ({ status: item.status, dueAt: item.dueAt })),
        deliverables: mission.deliverables.map((item) => ({ status: item.status })),
      })),
      contracts: (missionDashboard?.contracts ?? []).map((item) => ({ status: item.status, signatureCount: item.signatureCount })),
      actionItems: input.actionItems,
      now: input.now,
    });

    if (rfq.status === "error") { counts.openRequests = null; counts.quotesToReview = null; }
    if (missions.status === "error") { counts.activeMissions = null; counts.pendingDecisions = null; counts.upcomingDue = null; }

    const featured = pickFeaturedRequest(orgRequests);
    let comparisonSnapshot: QuoteComparison | null = null;
    if (input.includeComparison && featured?.rfqId) {
      const compared = await repo.comparison(featured.rfqId);
      comparisonSnapshot = compared.status === "success" ? compared.value : null;
    }
    const featuredProject: ClientFeaturedProject | null = featured
      ? {
          requestId: featured.id,
          title: featured.description,
          status: featured.status,
          createdAt: featured.createdAt,
          quoteCount: featured.quoteCount,
          href: `/${input.locale}/client/demandes/${featured.id}`,
          steps: clientJourneySteps(featured.status),
        }
      : null;
    const comparison: ClientHomeComparison | null = featured && comparisonSnapshot && comparisonSnapshot.rows.length > 0
      ? {
          requestId: featured.id,
          href: `/${input.locale}/client/demandes/${featured.id}`,
          description: featured.description,
          columns: comparisonSnapshot.rows.slice(0, 2).map((row, index) => ({
            quoteId: row.quoteId,
            label: index === 0 ? (input.locale === "ar" ? "العرض أ" : "Offre A") : (input.locale === "ar" ? "العرض ب" : "Offre B"),
            durationDays: row.durationDays,
            deliverablesCount: row.deliverablesCount,
            totalMinor: row.totalMinor,
            currency: row.currency,
            priceRank: row.priceRank,
          })),
        }
      : null;

    return {
      status: "success",
      stage: resolveClientHomeStage({
        hasOrganization: true,
        openRequests: counts.openRequests,
        activeMissions: counts.activeMissions,
        isTeamLead: input.isTeamLead,
      }),
      counts,
      lastRequestId: featured?.id ?? orgRequests[0]?.id ?? null,
      organizationName: missionDashboard?.organizationName ? organizationDisplayLabel(missionDashboard.organizationName, input.locale) : null,
      ...(partialSources.length ? { partialSources } : {}),
      featuredProject,
      comparison,
      insights: toClientHomeInsights({
        actionItems: input.actionItems,
        milestones: (missionDashboard?.missions ?? []).flatMap((mission) => mission.milestones),
        now: input.now,
      }),
    };
  } catch {
    return { status: "error", reason: "UNAVAILABLE", counts: emptyUnavailable, insights: emptyInsights };
  }
}
