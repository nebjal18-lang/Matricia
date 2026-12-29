import type { UserActionItem } from "@/modules/shared/lib/action-center/model";

export type ClientHomeCounts = {
  openRequests: number | null;
  quotesToReview: number | null;
  activeMissions: number | null;
  pendingDecisions: number | null;
  upcomingDue: number | null;
};

export type ClientHomeStage = "new" | "active" | "team";

export type ClientPrioritySituation =
  | "DIAGNOSTIC"
  | "DOCUMENT"
  | "QUOTES"
  | "CONTRACT"
  | "DELIVERABLE"
  | "INVOICE"
  | "MESSAGE"
  | "APPROVAL"
  | "REQUEST"
  | "GENERIC";

export type ClientActionTone = "violet" | "mint" | "rose" | "peach";

export type ClientPriorityRow = {
  id: string;
  situation: ClientPrioritySituation;
  title: string;
  dossier: string;
  cta: string;
  tone: ClientActionTone;
  dueAt: string | null;
  owner: string;
  href: string;
  priority: UserActionItem["priority"];
};

export type ClientFeedRow = {
  id: string;
  title: string;
  href: string;
  dueAt: string | null;
};

const OPEN_REQUEST = new Set([
  "DRAFT",
  "INFORMATION_REQUIRED",
  "READY",
  "MATCHING",
  "RFQ_OPEN",
  "QUOTES_RECEIVED",
  "CLIENT_REVIEW",
  "PROVIDER_SELECTED",
  "CONTRACT_PENDING",
]);

/**
 * Same definitions as the client "Projets & missions" screen: a milestone is open while
 * PENDING, IN_PROGRESS or SUBMITTED; a client decision is a SUBMITTED deliverable or a
 * SUBMITTED milestone awaiting acceptance.
 */
export const OPEN_MILESTONE_STATUSES: ReadonlySet<string> = new Set(["PENDING", "IN_PROGRESS", "SUBMITTED"]);

export function isOpenMilestone(status: string): boolean {
  return OPEN_MILESTONE_STATUSES.has(status);
}

export function countMissionDecisions(mission: {
  milestones: ReadonlyArray<{ status: string }>;
  deliverables: ReadonlyArray<{ status: string }>;
}): number {
  return mission.deliverables.filter((item) => item.status === "SUBMITTED").length
    + mission.milestones.filter((item) => item.status === "SUBMITTED").length;
}

export function computeClientHomeCounts(input: {
  requests?: Array<{ status: string; quoteCount: number }> | null;
  missions?: Array<{ status: string; milestones: Array<{ status: string; dueAt: string | null }>; deliverables: Array<{ status: string }> }> | null;
  contracts?: Array<{ status: string; signatureCount: number }> | null;
  actionItems: readonly UserActionItem[];
  now: string;
  snapshotUnavailable?: boolean;
}): ClientHomeCounts {
  if (input.snapshotUnavailable) {
    return { openRequests: null, quotesToReview: null, activeMissions: null, pendingDecisions: null, upcomingDue: null };
  }
  const requests = input.requests ?? [];
  const missions = input.missions ?? [];
  const contracts = input.contracts ?? [];
  const now = Date.parse(input.now);
  const week = now + 7 * 86_400_000;

  const openRequests = requests.filter((item) => OPEN_REQUEST.has(item.status)).length;
  const quotesToReview = requests.reduce((sum, item) => sum + (item.quoteCount > 0 && ["RFQ_OPEN", "QUOTES_RECEIVED", "CLIENT_REVIEW"].includes(item.status) ? item.quoteCount : 0), 0);
  const activeMissions = missions.filter((item) => !["COMPLETED", "CANCELLED", "CLOSED"].includes(item.status)).length;
  const pendingSignatures = contracts.filter((item) => item.status !== "SIGNED" && item.status !== "ACTIVE" && item.signatureCount === 0).length;
  const pendingDeliverables = missions
    .filter((mission) => !["COMPLETED", "CANCELLED", "CLOSED"].includes(mission.status))
    .reduce((sum, mission) => sum + countMissionDecisions(mission), 0);
  const pendingDecisions = pendingSignatures + pendingDeliverables + input.actionItems.filter((item) => item.requiresHumanReview || item.kind === "APPROVAL").length;
  const upcomingDue = [
    ...input.actionItems.filter((item) => item.dueAt && Date.parse(item.dueAt) >= now && Date.parse(item.dueAt) <= week),
    ...missions.flatMap((mission) => mission.milestones.filter((item) => item.dueAt && isOpenMilestone(item.status) && Date.parse(item.dueAt) >= now && Date.parse(item.dueAt) <= week)),
  ].length;

  return { openRequests, quotesToReview, activeMissions, pendingDecisions, upcomingDue };
}

export function resolveClientHomeStage(input: {
  hasOrganization: boolean;
  openRequests: number | null;
  activeMissions: number | null;
  isTeamLead: boolean;
}): ClientHomeStage {
  if (input.isTeamLead && ((input.openRequests ?? 0) > 0 || (input.activeMissions ?? 0) > 0)) return "team";
  if ((input.openRequests ?? 0) > 0 || (input.activeMissions ?? 0) > 0) return "active";
  return input.hasOrganization ? "new" : "new";
}

export function inferClientSituation(item: UserActionItem): ClientPrioritySituation {
  const hay = `${item.title} ${item.detail} ${item.href}`.toLowerCase();
  if (item.kind === "MESSAGE" || hay.includes("messagerie")) return "MESSAGE";
  if (item.kind === "APPROVAL" || hay.includes("approb")) return "APPROVAL";
  if (hay.includes("diagnostic") || hay.includes("bilan") || hay.includes("تشخيص")) return "DIAGNOSTIC";
  if (hay.includes("document") || hay.includes("conform") || hay.includes("pièce") || hay.includes("مستند")) return "DOCUMENT";
  if (hay.includes("devis") || hay.includes("quote") || hay.includes("عرض") || hay.includes("compar")) return "QUOTES";
  if (hay.includes("contrat") || hay.includes("sign") || hay.includes("عقد")) return "CONTRACT";
  if (hay.includes("livrable") || hay.includes("deliver") || hay.includes("تسليم")) return "DELIVERABLE";
  if (hay.includes("facture") || hay.includes("invoice") || hay.includes("فاتور")) return "INVOICE";
  return "GENERIC";
}

export function countClientSituation(items: readonly UserActionItem[], situation: ClientPrioritySituation): number {
  return items.filter((item) => inferClientSituation(item) === situation).length;
}

export function proposedActionLabel(situation: ClientPrioritySituation, locale: "fr" | "ar"): string {
  const fr: Record<ClientPrioritySituation, string> = {
    DIAGNOSTIC: "Reprendre un bilan",
    DOCUMENT: "Compléter une pièce",
    QUOTES: "Comparer les offres reçues",
    CONTRACT: "Examiner le contrat",
    DELIVERABLE: "Examiner un livrable",
    INVOICE: "Consulter la facture",
    MESSAGE: "Répondre à un message",
    APPROVAL: "Décider",
    REQUEST: "Reprendre ma demande",
    GENERIC: "Ouvrir",
  };
  const ar: Record<ClientPrioritySituation, string> = {
    DIAGNOSTIC: "استئناف تحليل",
    DOCUMENT: "استكمال مستند",
    QUOTES: "مقارنة العروض المستلمة",
    CONTRACT: "مراجعة العقد",
    DELIVERABLE: "مراجعة تسليم",
    INVOICE: "عرض الفاتورة",
    MESSAGE: "الرد على رسالة",
    APPROVAL: "اتخاذ قرار",
    REQUEST: "استئناف طلبي",
    GENERIC: "فتح",
  };
  return locale === "ar" ? ar[situation] : fr[situation];
}

export function actionCtaLabel(situation: ClientPrioritySituation, locale: "fr" | "ar"): string {
  const fr: Record<ClientPrioritySituation, string> = {
    DIAGNOSTIC: "Voir le bilan",
    DOCUMENT: "Ajouter la pièce",
    QUOTES: "Comparer",
    CONTRACT: "Voir le contrat",
    DELIVERABLE: "Voir le livrable",
    INVOICE: "Voir la facture",
    MESSAGE: "Répondre",
    APPROVAL: "Décider",
    REQUEST: "Reprendre ma demande",
    GENERIC: "Ouvrir",
  };
  const ar: Record<ClientPrioritySituation, string> = {
    DIAGNOSTIC: "عرض التحليل",
    DOCUMENT: "إضافة المستند",
    QUOTES: "مقارنة",
    CONTRACT: "عرض العقد",
    DELIVERABLE: "عرض التسليم",
    INVOICE: "عرض الفاتورة",
    MESSAGE: "الرد",
    APPROVAL: "اتخاذ قرار",
    REQUEST: "استئناف طلبي",
    GENERIC: "فتح",
  };
  return locale === "ar" ? ar[situation] : fr[situation];
}

export function actionTone(situation: ClientPrioritySituation): ClientActionTone {
  if (situation === "QUOTES") return "mint";
  if (situation === "DELIVERABLE") return "rose";
  if (situation === "DOCUMENT" || situation === "REQUEST") return "peach";
  return "violet";
}

export function isResumeRequestStatus(status: string): boolean {
  return status === "DRAFT" || status === "INFORMATION_REQUIRED";
}

export function featuredRequestSituation(status: string): ClientPrioritySituation {
  if (isResumeRequestStatus(status)) return "REQUEST";
  if (["RFQ_OPEN", "QUOTES_RECEIVED", "CLIENT_REVIEW"].includes(status)) return "QUOTES";
  if (["PROVIDER_SELECTED", "CONTRACT_PENDING"].includes(status)) return "CONTRACT";
  if (["CONTRACTED", "MISSION_ACTIVE", "IN_PROGRESS"].includes(status)) return "DELIVERABLE";
  return "REQUEST";
}

function withOrganizationContext(href: string, organizationQuery: string): string {
  if (!organizationQuery) return href;
  const base = "https://matricia.invalid";
  const url = new URL(href, base);
  if (url.origin !== base) return href;
  for (const [key, value] of new URLSearchParams(organizationQuery)) url.searchParams.set(key, value);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function toClientPriorityRows(items: readonly UserActionItem[], locale: "fr" | "ar", organizationQuery: string): ClientPriorityRow[] {
  return items.map((item) => {
    const situation = inferClientSituation(item);
    const href = withOrganizationContext(item.href, organizationQuery);
    return {
      id: item.id,
      situation,
      title: proposedActionLabel(situation, locale),
      // A conversation is named by its subject: its detail is only an alias and a counter.
      dossier: situation === "MESSAGE" ? item.title : item.detail || item.title,
      cta: actionCtaLabel(situation, locale),
      tone: actionTone(situation),
      dueAt: item.dueAt,
      owner: item.kind === "APPROVAL" ? (locale === "ar" ? "مسؤول مخوّل" : "Responsable habilité") : (locale === "ar" ? "أنت" : "Vous"),
      href,
      priority: item.priority,
    };
  });
}

/** Prefers the live demande over an empty approvals feed. */
export function buildClientHomePriorityRows(input: {
  items: readonly UserActionItem[];
  featured: ClientFeaturedProject | null;
  locale: "fr" | "ar";
  organizationQuery: string;
  nextStepLabel: string;
  limit?: number;
}): ClientPriorityRow[] {
  const limit = input.limit ?? 3;
  const fromActions = toClientPriorityRows(input.items, input.locale, input.organizationQuery);
  if (!input.featured) return fromActions.slice(0, limit);
  const situation = featuredRequestSituation(input.featured.status);
  const featuredRow: ClientPriorityRow = {
    id: `request:${input.featured.requestId}`,
    situation,
    title: proposedActionLabel(situation, input.locale),
    dossier: `${input.featured.title} — ${input.nextStepLabel}`,
    cta: actionCtaLabel(situation, input.locale),
    tone: actionTone(situation),
    dueAt: null,
    owner: input.locale === "ar" ? "أنت" : "Vous",
    href: input.featured.href,
    priority: isResumeRequestStatus(input.featured.status) ? "HIGH" : "MEDIUM",
  };
  const rest = fromActions.filter((row) => !row.href.includes(input.featured!.requestId));
  return [featuredRow, ...rest].slice(0, limit);
}

/**
 * "À traiter maintenant": the live request, then the inbox by urgency. Deliverables awaiting the
 * client have no inbox item, so the count of pending decisions adds the line that opens them.
 */
export function buildClientHomeTodoRows(input: {
  items: readonly UserActionItem[];
  featured: ClientFeaturedProject | null;
  pendingDecisions: number;
  locale: "fr" | "ar";
  organizationQuery: string;
  nextStepLabel: string;
  decisionsLabel: string;
}): ClientPriorityRow[] {
  const rows = buildClientHomePriorityRows({ ...input, limit: Number.POSITIVE_INFINITY });
  const covered = rows.some((row) => ["DELIVERABLE", "CONTRACT", "APPROVAL"].includes(row.situation));
  if (input.pendingDecisions > 0 && !covered) {
    rows.splice(input.featured ? 1 : 0, 0, {
      id: "pending-decisions",
      situation: "DELIVERABLE",
      title: proposedActionLabel("DELIVERABLE", input.locale),
      dossier: input.decisionsLabel,
      cta: actionCtaLabel("DELIVERABLE", input.locale),
      tone: actionTone("DELIVERABLE"),
      dueAt: null,
      owner: input.locale === "ar" ? "أنت" : "Vous",
      href: `/${input.locale}/client/missions${input.organizationQuery}`,
      priority: "HIGH",
    });
  }
  return rows;
}

/** A need is free text: its first clause makes the title, the rest the subtitle. */
export function splitProjectTitle(description: string): { title: string; detail: string | null } {
  const text = description.trim();
  const colon = text.search(/\s*[:：]\s/u);
  if (colon > 0 && colon <= 70) {
    const detail = text.slice(colon).replace(/^\s*[:：]\s*/u, "");
    return { title: text.slice(0, colon), detail: detail ? detail.charAt(0).toUpperCase() + detail.slice(1) : null };
  }
  if (text.length <= 70) return { title: text.replace(/[.。]$/u, ""), detail: null };
  const cut = text.lastIndexOf(" ", 60);
  return { title: `${text.slice(0, cut > 20 ? cut : 60)}…`, detail: text };
}

export type ClientHomeStep = { id: "need" | "offers" | "choice" | "mission"; state: "done" | "current" | "todo" };

/** Four readable steps of the mockup, folded from the six stages of a request. */
export function clientHomeSteps(steps: ClientFeaturedProject["steps"]): ClientHomeStep[] {
  const fold: Record<ClientJourneyStepId, number> = { need: 0, consultation: 1, quotes: 1, contract: 2, mission: 3, delivery: 3 };
  const current = fold[steps.find((step) => step.current)?.id ?? "need"];
  return (["need", "offers", "choice", "mission"] as const).map((id, index) => ({ id, state: index < current ? "done" : index === current ? "current" : "todo" }));
}

export function filterClientFacingActions(items: readonly UserActionItem[], hasPlatformRole: boolean): UserActionItem[] {
  if (hasPlatformRole) return [...items];
  return items.filter((item) => !item.href.includes("/administration/"));
}

export type ClientJourneyStepId = "need" | "consultation" | "quotes" | "contract" | "mission" | "delivery";

export function toClientInboxRows(items: readonly UserActionItem[], situation: ClientPrioritySituation, organizationQuery: string, limit = 3): ClientFeedRow[] {
  return items
    .filter((item) => inferClientSituation(item) === situation)
    .slice(0, limit)
    .map((item) => ({
      id: item.id,
      title: item.title,
      href: withOrganizationContext(item.href, organizationQuery),
      dueAt: item.dueAt,
    }));
}

export function toClientDeadlineRows(input: {
  items: readonly UserActionItem[];
  milestone: { title: string; dueAt: string | null } | null;
  missionsHref: string;
  now: string;
  organizationQuery: string;
  limit?: number;
}): ClientFeedRow[] {
  const limit = input.limit ?? 3;
  const fromActions = input.items
    .filter((item) => item.dueAt && Date.parse(item.dueAt) >= Date.parse(input.now))
    .map((item) => ({
      id: item.id,
      title: item.title,
      href: withOrganizationContext(item.href, input.organizationQuery),
      dueAt: item.dueAt,
    }));
  // An open milestone without a due date is still the next milestone: it sorts last.
  const extra = input.milestone?.title && !fromActions.some((row) => row.title === input.milestone?.title)
    ? [{ id: "milestone", title: input.milestone.title, href: input.missionsHref, dueAt: input.milestone.dueAt }]
    : [];
  return [...fromActions, ...extra]
    .sort((left, right) => Date.parse(left.dueAt ?? "9999-12-31") - Date.parse(right.dueAt ?? "9999-12-31"))
    .slice(0, limit);
}

export type ClientFeaturedProject = {
  requestId: string;
  title: string;
  status: string;
  createdAt: string;
  quoteCount: number;
  href: string;
  steps: Array<{ id: ClientJourneyStepId; current: boolean; done: boolean }>;
};

export type ClientComparisonColumn = {
  quoteId: string;
  label: string;
  durationDays: number;
  deliverablesCount: number;
  totalMinor: string;
  currency: string;
  priceRank: number;
  exclusions?: string;
};

export type ClientHomeComparison = {
  requestId: string;
  href: string;
  description: string;
  columns: ClientComparisonColumn[];
};

export type ClientHomeInsights = {
  documentsToReview: number | null;
  nextMilestoneTitle: string | null;
  nextMilestoneDue: string | null;
  messagesToHandle: number | null;
};

export function pickFeaturedRequest<T extends { status: string; quoteCount: number }>(requests: readonly T[]): T | null {
  return requests.find((item) => item.quoteCount > 0 && ["RFQ_OPEN", "QUOTES_RECEIVED", "CLIENT_REVIEW"].includes(item.status))
    ?? requests.find((item) => OPEN_REQUEST.has(item.status))
    ?? null;
}

export function clientJourneySteps(status: string): Array<{ id: ClientJourneyStepId; current: boolean; done: boolean }> {
  const order: ClientJourneyStepId[] = ["need", "consultation", "quotes", "contract", "mission", "delivery"];
  const current: ClientJourneyStepId =
    ["COMPLETED", "CLOSED"].includes(status) ? "delivery"
      : status === "CONTRACTED" ? "mission"
        : ["CONTRACT_PENDING", "PROVIDER_SELECTED"].includes(status) ? "contract"
          : ["RFQ_OPEN", "QUOTES_RECEIVED", "CLIENT_REVIEW"].includes(status) ? "quotes"
            : ["MATCHING", "READY"].includes(status) ? "consultation"
              : "need";
  const index = order.indexOf(current);
  return order.map((id, stepIndex) => ({ id, current: stepIndex === index, done: stepIndex < index }));
}

export function toClientHomeInsights(input: {
  actionItems: readonly UserActionItem[];
  milestones: Array<{ title: string; status: string; dueAt: string | null }>;
  now: string;
  snapshotUnavailable?: boolean;
}): ClientHomeInsights {
  if (input.snapshotUnavailable) {
    return { documentsToReview: null, nextMilestoneTitle: null, nextMilestoneDue: null, messagesToHandle: null };
  }
  const now = Date.parse(input.now);
  const next = [...input.milestones]
    .filter((item) => isOpenMilestone(item.status))
    .sort((left, right) => Date.parse(left.dueAt ?? "9999-12-31") - Date.parse(right.dueAt ?? "9999-12-31"))[0] ?? null;
  return {
    documentsToReview: input.actionItems.filter((item) => inferClientSituation(item) === "DOCUMENT").length,
    nextMilestoneTitle: next?.title ?? null,
    nextMilestoneDue: next?.dueAt && Date.parse(next.dueAt) >= now ? next.dueAt : next?.dueAt ?? null,
    messagesToHandle: input.actionItems.filter((item) => inferClientSituation(item) === "MESSAGE").length,
  };
}
