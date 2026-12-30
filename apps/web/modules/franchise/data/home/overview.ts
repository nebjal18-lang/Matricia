import { ruleResultNames } from "@/modules/franchise/data/library/rule-names";
import { toHomeProgress, type HomeProgress } from "@/modules/client/data/home/extras-model";
import { PIPELINE_STAGES, type FranchiseCrmDashboard, type PipelineStage } from "@/modules/franchise/data/crm/model";
import { reviewStatuses, type FranchiseCatalogKind, type FranchiseCatalogRow, type FranchiseLibraryWorkspace } from "@/modules/franchise/data/library/workspace-model";
import { isArabicTranslation } from "@/modules/shared/lib/i18n/arabic-text";

export type FranchiseJourneyStepId = "services" | "questionnaires" | "rules" | "simulation" | "submission" | "publication" | "answers";
/** `value` is the figure under the step; null when the source could not be read. */
export type FranchiseJourneyStep = { id: FranchiseJourneyStepId; state: "done" | "current" | "upcoming"; value: number | null };

export type FranchiseQueueState = "RETURNED" | "DRAFT" | "SIMULATION" | "REVIEW" | "APPROVED";
export type FranchiseQueueNext = "FIX" | "ADD_FRENCH" | "ADD_ARABIC" | "SUBMIT" | "FINISH_SIMULATION" | "WAIT" | "PUBLICATION";
export type FranchiseQueueRow = {
  id: string;
  kind: FranchiseCatalogKind;
  title: string;
  version: string | null;
  french: boolean;
  arabic: boolean;
  state: FranchiseQueueState;
  next: FranchiseQueueNext;
  /** Matricia's reason when the item came back. */
  comment: string | null;
  href: string;
};

export type FranchiseHomeOverview = {
  journey: FranchiseJourneyStep[];
  /** `total` counts the whole library; `rows` only what the first page of it shows. */
  queue: { rows: FranchiseQueueRow[]; total: number };
  progress: HomeProgress;
  territory: { fr: string; ar: string } | null;
};

const QUEUE_LIMIT = 5;
const STATE_ORDER: FranchiseQueueState[] = ["RETURNED", "DRAFT", "SIMULATION", "REVIEW", "APPROVED"];
const RETIRED = new Set(["ARCHIVED", "RETIRED", "SUPERSEDED"]);

/** Exact size of one part of the library: the lists themselves only hold their first 25 items. */
export function libraryTotal(library: FranchiseLibraryWorkspace, kind: "SERVICE" | "QUESTIONNAIRE" | "RULE" | "QUESTION", loaded: number): number {
  const total = library.serverPage?.groups[kind].total ?? 0;
  return total > (library.serverPage?.pageSize ?? 0) ? total : loaded;
}

const hasReached = (stage: PipelineStage, target: PipelineStage) => PIPELINE_STAGES.indexOf(stage) >= PIPELINE_STAGES.indexOf(target);

/**
 * From the first service to the first client answer. A step is done when the records prove it;
 * the first step not done is the current one, the others are still to come.
 */
export function franchiseJourney(library: FranchiseLibraryWorkspace, crm: FranchiseCrmDashboard | null): FranchiseJourneyStep[] {
  const kept = (rows: readonly FranchiseCatalogRow[]) => rows.filter((item) => !RETIRED.has(item.status)).length;
  const services = libraryTotal(library, "SERVICE", kept(library.services));
  const questionnaires = libraryTotal(library, "QUESTIONNAIRE", kept(library.questionnaires));
  const rules = libraryTotal(library, "RULE", kept(library.rules));
  const answers = crm ? crm.prospects.filter((item) => item.franchiseId === library.mandate.franchiseId && item.type === "CLIENT" && hasReached(item.stage, "DIAGNOSTIC_STARTED")).length : null;
  const { inReview, published } = library.counts;
  // A questionnaire only leaves the draft stage through its simulation.
  const simulated = library.questionnaires.some((item) => item.status !== "DRAFT" && item.status !== "LOCAL_TEST" && !RETIRED.has(item.status));
  const steps: Array<{ id: FranchiseJourneyStepId; done: boolean; value: number | null }> = [
    { id: "services", done: services > 0, value: services },
    { id: "questionnaires", done: questionnaires > 0, value: questionnaires },
    { id: "rules", done: rules > 0, value: rules },
    { id: "simulation", done: simulated, value: library.questionnaires.filter((item) => item.status === "LOCAL_TEST").length },
    { id: "submission", done: inReview + published > 0, value: inReview },
    { id: "publication", done: published > 0, value: published },
    { id: "answers", done: (answers ?? 0) > 0, value: answers },
  ];
  const current = steps.findIndex((step) => !step.done);
  return steps.map((step, index) => ({ id: step.id, value: step.value, state: step.done ? "done" : index === current ? "current" : "upcoming" }));
}

function lastReview(row: FranchiseCatalogRow) {
  return [...(row.reviewEvents ?? [])].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))[0] ?? null;
}

function queueState(row: FranchiseCatalogRow): FranchiseQueueState | null {
  if (row.status === "REJECTED" || row.status === "CHANGES_REQUESTED") return "RETURNED";
  if (row.status === "DRAFT") return lastReview(row)?.status === "REJECTED" ? "RETURNED" : "DRAFT";
  if (row.status === "LOCAL_TEST") return "SIMULATION";
  if (reviewStatuses.has(row.status)) return "REVIEW";
  return row.status === "APPROVED" ? "APPROVED" : null;
}

function nextStep(state: FranchiseQueueState, french: boolean, arabic: boolean): FranchiseQueueNext {
  if (state === "RETURNED") return "FIX";
  if (state === "REVIEW") return "WAIT";
  if (state === "APPROVED") return "PUBLICATION";
  if (!french) return "ADD_FRENCH";
  if (!arabic) return "ADD_ARABIC";
  return state === "SIMULATION" ? "FINISH_SIMULATION" : "SUBMIT";
}

/** Contents that still need work, Matricia's returns first. Published contents are not work. */
export function franchiseWorkQueue(library: FranchiseLibraryWorkspace, locale: "fr" | "ar"): FranchiseHomeOverview["queue"] {
  const rows = [...library.services, ...library.questionnaires, ...library.rules].flatMap((row): FranchiseQueueRow[] => {
    const state = queueState(row);
    if (!state) return [];
    const names = row.kind === "RULE" ? ruleResultNames(row.rulePayload?.actions ?? []) : { fr: row.nameFr, ar: row.nameAr };
    const french = Boolean(names.fr?.trim()), arabic = isArabicTranslation(names.ar, names.fr);
    return [{
      id: row.id,
      kind: row.kind,
      title: (locale === "ar" ? names.ar?.trim() || names.fr?.trim() : names.fr?.trim() || names.ar?.trim()) || row.title,
      version: row.versionLabel,
      french,
      arabic,
      state,
      next: nextStep(state, french, arabic),
      comment: state === "RETURNED" ? lastReview(row)?.comment ?? null : null,
      href: row.href,
    }];
  });
  rows.sort((a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state) || a.title.localeCompare(b.title, locale));
  return { rows: rows.slice(0, QUEUE_LIMIT), total: Math.max(rows.length, library.counts.drafts + library.counts.inReview) };
}

/** Contacts invited, registered, then clients who started a diagnostic, month after month. */
function networkProgress(crm: FranchiseCrmDashboard | null, franchiseId: string, now: string): HomeProgress {
  if (!crm) return { status: "unavailable" };
  const prospects = crm.prospects.filter((item) => item.franchiseId === franchiseId);
  const reachedAt = (target: PipelineStage) => prospects.flatMap((item) => {
    const dates = item.pipelineEvents.filter((event) => hasReached(event.to, target)).map((event) => event.occurredAt).sort();
    return dates[0] ? [dates[0]] : [];
  });
  return toHomeProgress({
    now,
    requests: prospects.flatMap((item) => item.invitation?.sentAt ?? item.createdAt ?? []),
    offers: reachedAt("REGISTERED"),
    missions: reachedAt("DIAGNOSTIC_STARTED"),
  });
}

export function buildFranchiseHomeOverview(input: { locale: "fr" | "ar"; now: string; library: FranchiseLibraryWorkspace; crm: FranchiseCrmDashboard | null }): FranchiseHomeOverview {
  const { library, crm } = input;
  const territory = crm?.franchises.find((item) => item.id === library.mandate.franchiseId)?.territory ?? null;
  return {
    journey: franchiseJourney(library, crm),
    queue: franchiseWorkQueue(library, input.locale),
    progress: networkProgress(crm, library.mandate.franchiseId, input.now),
    territory: territory ? { fr: territory.nameFr, ar: territory.nameAr } : null,
  };
}
