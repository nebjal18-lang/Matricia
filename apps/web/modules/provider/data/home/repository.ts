import { casablancaDayKey } from "@/modules/shared/lib/format/display";
import {capacitySummaryStatus} from "@/modules/provider/data/qualification/capacity-summary";
import {interventionModeLabel} from "@/modules/provider/data/qualification/intervention-modes";
import type { HomeProgress } from "@/modules/client/data/home/extras-model";
import { loadProviderHomeActivity } from "./activity";
import { countDocumentExpiry, type ProviderAdviceInput } from "./advice";
import { loadProviderGlobalAvailability } from "@/modules/provider/data/availability/repository";
import { moroccoRegionName } from "@/modules/shared/lib/geo/morocco-regions";
import { loadProviderQuotes } from "@/modules/provider/data/quotes/repository";
import { loadProviderMissions } from "@/modules/provider/data/missions/repository";
import { loadProviderDashboard } from "@/modules/provider/data/qualification/repository";
import { loadProviderQualificationQuestionnaire, questionnaireProgressCounts } from "@/modules/provider/data/qualification/questionnaire";
import { loadProviderBilling } from "@/modules/provider/data/billing/repository";
import { loadProviderClientReceivables, totalReceivables } from "@/modules/provider/data/billing/client-receivables";
import { loadProviderReviewSlaBusinessDays } from "./review-sla";
import { loadProviderReputation } from "@/modules/provider/data/reputation/repository";
import { consultationRowsFromInvitations } from "@/modules/provider/data/spaces/list-rows";
import { computeProviderQualificationProgress, type ProviderQualificationProgress } from "@/modules/provider/data/qualification/progress";
import { summarizeMatriciaBalance, type MatriciaBalance } from "@/modules/provider/data/billing/matricia-balance";
import type { UserActionItem } from "@/modules/shared/lib/action-center/model";
import {
  buildProviderBlockers,
  buildProviderDomainActionItems,
  buildProviderMissionActionItems,
  computeProviderHomeCounts,
  resolveProviderHomeStage,
  type ProviderBlocker,
  type ProviderHomeCounts,
  type ProviderHomeStage,
} from "./view-model";

export type ProviderHomeSnapshot =
  | {
      status: "success";
      stage: ProviderHomeStage | null;
      profileComplete: boolean;
      counts: ProviderHomeCounts;
      blockers: ProviderBlocker[];
      organizationName: string | null;
      organizationId: string | null;
      treatItems: readonly UserActionItem[];
      /** `answerBy` is empty once the answer date is past. */
      consultations: Array<{ id: string; title: string; region?: string; answerBy?: string | null; status: string; href: string; tone: "sky" | "peach" | "mint" | "violet" }>;
      capacity: { status: string; domains: string; zones: string; modalities?:string };
      /** `overallBasisPoints` and `badge` come from the latest calculated evaluation; null before the first one. */
      reputation: { published: number | null; latest: string | null; overallBasisPoints?: number | null; badge?: string | null };
      /** Requests, offers and missions over six months. */
      activity?: HomeProgress;
      /** Services Matricia accepted; null when the folder is unreadable. */
      acceptedServices?: number | null;
      /** Qualification progress (5 steps) computed in the data layer; null when unavailable. */
      qualification?: ProviderQualificationProgress | null;
      /** Amount owed to Matricia; null when billing is unavailable. */
      matriciaBalance?: MatriciaBalance | null;
      /** Facts feeding the contextual advice block; fields are null when their source is unreadable. */
      advice?: ProviderAdviceInput;
      /** Stored overall provider status (restrictions included); null when unreadable. */
      profileStatus?: string | null;
      /** Still to collect from clients; null when unreadable. */
      clientReceivables?: { totals: Array<{ currency: string; amountMinor: string }>; billableNow: number; missions: number } | null;
      /** Délai annoncé pour la revue du dossier, en jours ouvrés ; null quand il est illisible. */
      reviewSlaBusinessDays?: number | null;
    }
  | { status: "error"; reason: "UNAUTHENTICATED" | "UNAVAILABLE" | "NO_PROVIDER_ORGANIZATION"; counts: ProviderHomeCounts; blockers: ProviderBlocker[] };

const MISSION_DONE = new Set(["COMPLETED", "CANCELLED", "CLOSED"]);

const casablancaDate = (iso: string): string => casablancaDayKey(iso);

/** Latest calculated evaluation and the badge Matricia published, never an estimate. */
function latestEvaluation(result: Awaited<ReturnType<typeof loadProviderReputation>>, locale: "fr" | "ar"): { overallBasisPoints: number | null; badge: string | null } {
  if (result.status !== "success") return { overallBasisPoints: null, badge: null };
  const latest = [...(result.dashboard.snapshots ?? [])].sort((a, b) => Date.parse(b.calculatedAt) - Date.parse(a.calculatedAt))[0];
  const badge = (result.dashboard.badges ?? []).find((item) => item.decision === "PUBLISHED");
  return { overallBasisPoints: latest?.scores.overall ?? null, badge: badge ? (locale === "ar" ? badge.labelAr : badge.labelFr) : null };
}

const emptyUnavailable: ProviderHomeCounts = {
  consultationsDue: null,
  quotesInProgress: null,
  activeMissions: null,
  deliverablesDue: null,
  invoicesOutstanding: null,
};

export async function loadProviderHomeSnapshot(input: {
  organizationId: string | null;
  locale: "fr" | "ar";
  actionItems: readonly UserActionItem[];
  now: string;
}): Promise<ProviderHomeSnapshot> {
  try {
    const withSoftBudget = async <T,>(promise: Promise<T>, fallback: T, budgetMs: number): Promise<T> => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await Promise.race([
          promise,
          new Promise<T>((resolve) => {
            timer = setTimeout(() => resolve(fallback), budgetMs);
          }),
        ]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    const [quotes, qualification, missions, billing, reputation, globalAvailability, questionnaire, receivables, reviewSlaBusinessDays, activity] = await Promise.all([
      loadProviderQuotes(input.organizationId ?? undefined, { mode: "consultations", tab: "answer", page: 1 }),
      loadProviderDashboard(input.organizationId ?? undefined),
      loadProviderMissions(input.locale, input.organizationId ?? undefined),
      withSoftBudget(loadProviderBilling(input.organizationId ?? undefined), { status: "error", reason: "QUERY_FAILED" }, 800),
      withSoftBudget(loadProviderReputation(input.organizationId ?? undefined), { status: "error", reason: "QUERY_FAILED" }, 800),
      withSoftBudget(loadProviderGlobalAvailability(input.organizationId), null, 800),
      // Same questionnaire facts as the "Mon dossier" page, so both show the same step count.
      input.organizationId ? withSoftBudget(loadProviderQualificationQuestionnaire(input.organizationId), null, 800) : Promise.resolve(null),
      input.organizationId ? withSoftBudget(loadProviderClientReceivables(input.organizationId, input.locale), null, 800) : Promise.resolve(null),
      withSoftBudget(loadProviderReviewSlaBusinessDays(), null, 800),
      input.organizationId ? withSoftBudget<HomeProgress>(loadProviderHomeActivity(input.organizationId, input.now), { status: "unavailable" }, 800) : Promise.resolve<HomeProgress>({ status: "unavailable" }),
    ]);

    if (quotes.status === "error" && quotes.reason === "UNAUTHENTICATED") {
      return { status: "error", reason: "UNAUTHENTICATED", counts: emptyUnavailable, blockers: [] };
    }
    if (quotes.status === "error" && quotes.reason === "NO_ORGANIZATION") {
      return { status: "error", reason: "NO_PROVIDER_ORGANIZATION", counts: emptyUnavailable, blockers: [] };
    }

    const quotesOk = quotes.status === "success";
    const qualOk = qualification.status === "success" && (!input.organizationId || qualification.dashboard.organizationId === input.organizationId);
    const missionsOk = missions.status === "success" && (!input.organizationId || missions.dashboard.organizationId === input.organizationId || (quotesOk && missions.dashboard.organizationId === quotes.dashboard.organizationId));
    const billingOk = billing.status === "success" && (!input.organizationId || billing.dashboard.organizationId === input.organizationId || (quotesOk && billing.dashboard.organizationId === quotes.dashboard.organizationId));

    if (!quotesOk && !qualOk) {
      return { status: "error", reason: "UNAVAILABLE", counts: emptyUnavailable, blockers: [] };
    }

    const orgId = quotesOk ? quotes.dashboard.organizationId : qualOk ? qualification.dashboard.organizationId : null;
    const orgName = quotesOk ? quotes.dashboard.organizationName : qualOk ? qualification.dashboard.organizationName : null;

    const counts = computeProviderHomeCounts({
      invitations: quotesOk ? quotes.dashboard.invitations.map((item) => ({ status: item.status, deadline: item.deadline, quote: item.quote ? { status: item.quote.status } : null })) : null,
      missions: missionsOk
        ? missions.dashboard.missions.map((mission) => ({
            status: mission.status,
            milestones: mission.milestones.map((item) => ({ status: item.status, dueAt: item.dueAt })),
            deliverables: mission.deliverables.map((item) => ({ status: item.status })),
          }))
        : null,
      invoices: billingOk
        ? billing.dashboard.invoices.map((item) => ({ paymentStatus: item.paymentStatus, outstandingMinor: item.outstandingMinor }))
        : null,
      actionItems: input.actionItems,
      now: input.now,
      snapshotUnavailable: !quotesOk && !missionsOk,
    });

    const quoteAggregates = quotesOk ? (quotes.dashboard as typeof quotes.dashboard & {counts?:{consultationsDue:number;quotesInProgress:number};pagination?:unknown}) : null;
    const missionAggregates = missionsOk ? (missions.dashboard as typeof missions.dashboard & {counts?:{activeMissions:number|null;deliverablesDue:number|null};countsReadState?:"SUCCESS"|"UNAVAILABLE"}) : null;
    const billingAggregates = billingOk ? (billing.dashboard as typeof billing.dashboard & {counts?:{invoicesOutstanding:number|null}}) : null;
    // An aggregate is authoritative for a paged result; one transport page is
    // never a denominator for the whole company.
    // If a slice failed, null those counters rather than inventing zeros from empty arrays
    const safeCounts: ProviderHomeCounts = {
      consultationsDue: quoteAggregates?.counts?.consultationsDue ?? (quoteAggregates && !quoteAggregates.pagination ? counts.consultationsDue : null),
      quotesInProgress: quoteAggregates?.counts?.quotesInProgress ?? (quoteAggregates && !quoteAggregates.pagination ? counts.quotesInProgress : null),
      activeMissions: missionAggregates?.counts ? missionAggregates.counts.activeMissions : missionAggregates?.countsReadState ? null : missionsOk ? counts.activeMissions : null,
      deliverablesDue: missionAggregates?.counts ? missionAggregates.counts.deliverablesDue : missionAggregates?.countsReadState ? null : missionsOk ? counts.deliverablesDue : null,
      invoicesOutstanding: billingAggregates?.counts ? billingAggregates.counts.invoicesOutstanding : billingAggregates?.listPage !== undefined ? null : billingOk ? counts.invoicesOutstanding : null,
    };

    const services = qualOk
      ? qualification.dashboard.services.map((service) => ({
          label: input.locale === "ar" ? service.label.ar : service.label.fr,
          eligible: service.eligibility.eligible,
          reasons: service.eligibility.reasons,
          qualificationStatus: service.qualificationStatus,
        }))
      : [];

    const stage = qualOk ? resolveProviderHomeStage({
      profileOverallStatus: qualOk ? qualification.dashboard.profile?.overallStatus ?? null : null,
      hasServices: services.length > 0,
      blockedServices: services.filter((service) => !service.eligible).length,
      qualifiedServices: services.filter((service) => service.eligible).length,
    }) : null;

    const blockers = buildProviderBlockers({
      profileOverallStatus: qualOk ? qualification.dashboard.profile?.overallStatus ?? null : null,
      services,
      locale: input.locale,
    });

    const organizationQuery = input.organizationId ? `?organizationId=${encodeURIComponent(input.organizationId)}` : "";
    const invitationById = new Map(quotesOk ? quotes.dashboard.invitations.map((item) => [item.id, item]) : []);
    const consultations = quotesOk
      ? consultationRowsFromInvitations(quotes.dashboard.invitations, input.locale, organizationQuery).slice(0, 4).map((row) => ({
          id: row.id,
          title: row.title,
          region: moroccoRegionName(invitationById.get(row.id)?.regionCode ?? "", input.locale),
          answerBy: Date.parse(invitationById.get(row.id)?.deadline ?? "") > Date.parse(input.now) ? invitationById.get(row.id)?.deadline ?? null : null,
          status: row.status,
          href: row.href,
          tone: row.tone,
        }))
      : [];
    const missionItems = missionsOk
      ? buildProviderMissionActionItems({ missions: missions.dashboard.missions, locale: input.locale, organizationId: orgId, now: input.now })
      : [];
    const invitationItems = quotesOk
      ? buildProviderDomainActionItems({
          invitations: quotes.dashboard.invitations.map((item) => ({
            id: item.id,
            description: item.description,
            status: item.status,
            deadline: item.deadline,
            quote: item.quote ? { id: item.quote.id, status: item.quote.status } : null,
          })),
          locale: input.locale,
          organizationId: orgId,
          organizationName: orgName,
        })
      : [];
    // Work already signed first: a late correction costs more than a late answer.
    const treatItems = [...missionItems, ...invitationItems];
    const capacityServices = qualOk ? qualification.dashboard.services : [];
    const capacity = {
      // The organization-wide declaration drives matching; per-service capacity is the fallback summary.
      status: globalAvailability ?? (qualOk ? capacitySummaryStatus(capacityServices) : "UNAVAILABLE"),
      modalities:qualOk?qualification.dashboard.interventionModes?.map(mode=>interventionModeLabel(mode,input.locale)).join(" · ")||"—":"—",
      domains: [...new Set(capacityServices.map((service) => input.locale === "ar" ? service.libraryLabel.ar : service.libraryLabel.fr))].filter(Boolean).join(" · ") || "—",
      zones: qualOk ? qualification.dashboard.regionCodes?.map((code) => moroccoRegionName(code, input.locale)).join(" · ") || "—" : "—",
    };
    const publishedFeedback = reputation.status === "success" ? reputation.dashboard.feedback : [];
    const latestFeedback = publishedFeedback[0];
    const reputationPreview = {
      published: reputation.status === "success" ? publishedFeedback.length : null,
      latest: latestFeedback
        ? (input.locale === "ar" ? (latestFeedback.axes[0]?.messageAr ?? null) : (latestFeedback.axes[0]?.messageFr ?? null))
        : null,
      ...latestEvaluation(reputation, input.locale),
    };
    const profileStatus = qualOk ? qualification.dashboard.profile?.overallStatus ?? null : null;
    const profileComplete = Boolean(profileStatus && profileStatus !== "PROFILE_INCOMPLETE" && profileStatus !== "NOT_REQUESTED");

    const qualificationProgress = qualOk
      ? computeProviderQualificationProgress({
          profileExists: qualification.dashboard.profile !== null,
          identity: qualification.dashboard.identityProgress,
          overallStatus: qualification.dashboard.profile?.overallStatus ?? null,
          serviceCount: qualification.dashboard.services.length,
          regionCount: qualification.dashboard.regionCodes?.length ?? null,
          documentCount: qualification.dashboard.documents.length,
          requiredDocumentsComplete: qualification.dashboard.requiredDocumentsComplete,
          capacityDeclared: qualification.dashboard.services.length > 0 && qualification.dashboard.services.every((service) => service.capacityStatus !== "NOT_DECLARED"),
          questionnaire: questionnaire?.status === "success" ? questionnaireProgressCounts(questionnaire.dashboard) : null,
          partnerContractStatus: qualification.dashboard.profile?.partnerContractStatus ?? null,
          activeMissions: missionsOk ? missions.dashboard.missions.filter((mission) => !MISSION_DONE.has(mission.status)).length : 0,
        })
      : null;
    const matriciaBalance = billingOk ? summarizeMatriciaBalance(billing.dashboard.invoices, casablancaDate(input.now)) : null;

    const expiry = qualOk ? countDocumentExpiry(qualification.dashboard.documents, casablancaDate(input.now)) : null;
    const advice: ProviderAdviceInput = {
      regionCount: qualOk && Array.isArray(qualification.dashboard.regionCodes) ? qualification.dashboard.regionCodes.length : null,
      documentsExpired: expiry ? expiry.expired : null,
      documentsExpiringSoon: expiry ? expiry.expiringSoon : null,
      capacityStatus: capacity.status,
      consultationsDue: safeCounts.consultationsDue,
      matriciaOverdue: matriciaBalance ? matriciaBalance.overdue : null,
    };

    return {
      status: "success",
      stage,
      advice,
      qualification: qualificationProgress,
      profileStatus,
      reviewSlaBusinessDays,
      clientReceivables: receivables?.status === "success" ? { totals: totalReceivables(receivables.rows), billableNow: receivables.rows.filter((row) => row.billableNow).length, missions: receivables.rows.length } : null,
      matriciaBalance,
      profileComplete,
      counts: safeCounts,
      blockers,
      organizationName: orgName,
      organizationId: orgId,
      treatItems,
      consultations,
      capacity,
      reputation: reputationPreview,
      activity,
      acceptedServices: qualOk ? services.filter((service) => service.eligible).length : null,
    };
  } catch {
    return { status: "error", reason: "UNAVAILABLE", counts: emptyUnavailable, blockers: [] };
  }
}
