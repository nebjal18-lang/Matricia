import type { ContractMissionDashboard } from "@/modules/shared/lib/contracts-missions/model";
import { splitProjectTitle } from "@/modules/client/data/home/view-model";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";

type Mission = ContractMissionDashboard["missions"][number];
export type StepState = "done" | "current" | "todo" | "upcoming";
export type MissionValidation = { id: string; kind: "deliverable" | "milestone" | "amendment"; title: string; detail: string; href: string };
export type MissionBoardView = {
  projects: Array<{ id: string; title: string; href: string; selected: boolean }>;
  validations: MissionValidation[];
  /** Number of validations beyond the ones listed. */
  moreValidations: number;
  journey: Array<{ id: "need" | "offer" | "contract" | "mission" | "milestones" | "delivery"; state: StepState }>;
  steps: Array<{ id: string; title: string; detail: string; state: StepState }>;
  decision: { title: string; count: number; due: string | null; next: string | null; href: string } | null;
  files: Array<{ id: string; title: string; kind: "deliverable" | "contract"; detail: string; href: string }>;
};

const DONE = new Set(["ACCEPTED", "DONE", "COMPLETED"]);
const TO_REVIEW = new Set(["SUBMITTED", "IN_REVIEW", "UNDER_REVIEW"]);
const VISIBLE_VALIDATIONS = 4;
const VISIBLE_FILES = 6;

export function buildMissionsView({ missions, amendments, locale, query, selectedId }: {
  missions: readonly Mission[];
  amendments: ReadonlyArray<{ id: string; status: string; reason?: string }>;
  locale: Locale;
  query: string;
  selectedId?: string | undefined;
}): MissionBoardView {
  const fr = locale === "fr";
  const date = (value: string) => casablancaDateFormat(fr ? "fr-MA" : "ar-MA", { dateStyle: "medium" }).format(new Date(value));
  const reviewHref = (mission: Mission) => `/${locale}/client/missions/${mission.id}/jalons${query}`;
  const name = (mission: Mission, index: number) => (mission.title?.trim() ? splitProjectTitle(mission.title).title : null) ?? (fr ? `Projet ${index + 1}` : `المشروع ${index + 1}`);
  const milestonesOf = (mission: Mission) => mission.milestones.filter((item) => !item.retired);
  const deliverablesOf = (mission: Mission) => mission.deliverables.filter((item) => !item.retirement);

  const validations: MissionValidation[] = [
    ...missions.flatMap((mission, index) => {
      const deliverables = deliverablesOf(mission).filter((item) => TO_REVIEW.has(item.status));
      const covered = new Set(deliverables.map((item) => item.milestoneId));
      return [
        ...deliverables.map((item) => ({ id: item.id, kind: "deliverable" as const, title: item.label, detail: name(mission, index), href: reviewHref(mission) })),
        // A milestone whose deliverable is already listed would ask for the same review twice.
        ...milestonesOf(mission).filter((item) => TO_REVIEW.has(item.status) && !covered.has(item.id))
          .map((item) => ({ id: item.id, kind: "milestone" as const, title: item.title, detail: name(mission, index), href: reviewHref(mission) })),
      ];
    }),
    ...amendments.filter((item) => item.status === "PENDING_SIGNATURE")
      .map((item) => ({ id: item.id, kind: "amendment" as const, title: item.reason?.trim() || (fr ? "Avenant au contrat" : "ملحق بالعقد"), detail: workflowStatusLabel(item.status, locale), href: "#avenants" })),
  ];

  const focus = missions.find((item) => item.id === selectedId) ?? missions.find((item) => item.status !== "COMPLETED" && item.status !== "CANCELLED") ?? missions[0] ?? null;
  const milestones = focus ? milestonesOf(focus) : [];
  const deliverables = focus ? deliverablesOf(focus) : [];
  const firstOpen = milestones.findIndex((item) => !DONE.has(item.status));
  const facts = focus ? [true, true, true, Boolean(focus.startedAt), milestones.length > 0 && firstOpen === -1, focus.status === "COMPLETED"] : [];
  const current = facts.indexOf(false);
  const journeyIds = ["need", "offer", "contract", "mission", "milestones", "delivery"] as const;

  const toReview = milestones.find((item) => TO_REVIEW.has(item.status));
  const looseDeliverable = toReview ? undefined : deliverables.find((item) => TO_REVIEW.has(item.status));
  const decisionId = toReview?.id ?? looseDeliverable?.milestoneId ?? null;
  const following = decisionId ? milestones.slice(milestones.findIndex((item) => item.id === decisionId) + 1).find((item) => !DONE.has(item.status)) : undefined;
  const decisionMilestone = milestones.find((item) => item.id === decisionId);

  return {
    projects: missions.map((mission, index) => {
      const params = new URLSearchParams(query);
      params.set("projet", mission.id);
      return { id: mission.id, title: name(mission, index), href: `/${locale}/client/missions?${params}`, selected: mission.id === focus?.id };
    }),
    validations: validations.slice(0, VISIBLE_VALIDATIONS),
    moreValidations: Math.max(0, validations.length - VISIBLE_VALIDATIONS),
    journey: focus ? journeyIds.map((id, index) => ({ id, state: current === -1 || index < current ? "done" : index === current ? "current" : "upcoming" })) : [],
    steps: milestones.map((item, index) => ({
      id: item.id,
      title: item.title,
      detail: [workflowStatusLabel(item.status, locale), item.dueAt ? (fr ? `échéance ${date(item.dueAt)}` : `الأجل ${date(item.dueAt)}`) : null].filter(Boolean).join(" · "),
      state: DONE.has(item.status) ? "done" : index === firstOpen ? "current" : "upcoming",
    })),
    decision: focus && (toReview || looseDeliverable) ? {
      title: toReview?.title ?? looseDeliverable!.label,
      count: toReview ? deliverables.filter((item) => item.milestoneId === toReview.id && TO_REVIEW.has(item.status)).length : 1,
      due: decisionMilestone?.dueAt ? date(decisionMilestone.dueAt) : null,
      next: following?.title ?? null,
      href: reviewHref(focus),
    } : null,
    files: focus ? [
      ...deliverables.map((item) => ({ id: item.id, title: item.label, kind: "deliverable" as const, detail: workflowStatusLabel(item.status, locale), href: reviewHref(focus) })),
      { id: focus.contractVersionId, title: fr ? "Contrat signé" : "العقد الموقع", kind: "contract" as const, detail: fr ? `Version ${focus.contractSnapshot.version}` : `النسخة ${focus.contractSnapshot.version}`, href: `/${locale}/client/contrats${query}` },
    ].slice(-VISIBLE_FILES) : [],
  };
}
