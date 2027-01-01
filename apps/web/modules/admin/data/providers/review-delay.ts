// Délai de revue d'un dossier sous-traitant (plan de correction globale 4.6).
// Calcul pur : l'instant de référence et l'échéance (calculée en jours ouvrés par la base) sont fournis par
// l'appelant, pour un rendu identique côté serveur et côté client et des tests déterministes.
import { accord } from "@/modules/shared/lib/format/accord";
import { formatReviewBusinessDays, PROVIDER_REVIEW_WARNING_RATIO } from "@/modules/shared/lib/provider-review-sla";
export { PROVIDER_REVIEW_WARNING_RATIO };
const HOUR_MS = 3_600_000;
export type ProviderReviewDelayState = "ON_TRACK" | "DUE_SOON" | "OVERDUE";
export type ProviderReviewDelay = {
  state: ProviderReviewDelayState;
  /** Délai annoncé, en jours ouvrés. */
  slaBusinessDays: number;
  /** Heures entières écoulées depuis le début de la revue (jamais négatif). */
  elapsedHours: number;
  /** Heures entières restantes avant l'échéance ; 0 une fois le délai dépassé. */
  remainingHours: number;
  /** Heures entières de dépassement de l'échéance ; 0 tant que le délai court. */
  overdueHours: number;
};

/**
 * État du délai de revue d'un dossier. Retourne null quand le dossier n'est pas en revue, que la date de
 * début ou l'échéance est absente ou illisible, ou que le délai annoncé est inconnu : aucun indicateur n'est
 * alors affiché plutôt qu'une valeur inventée.
 */
export function providerReviewDelay(input: {
  companyStatus: string;
  reviewRequestedAt: string | null | undefined;
  reviewDueAt: string | null | undefined;
  slaBusinessDays: number | null | undefined;
  warningRatio?: number;
  now: Date;
}): ProviderReviewDelay | null {
  if (input.companyStatus !== "UNDER_REVIEW" || !input.reviewRequestedAt || !input.reviewDueAt) return null;
  const startedAt = Date.parse(input.reviewRequestedAt);
  const dueAt = Date.parse(input.reviewDueAt);
  const nowMs = input.now.getTime();
  const slaBusinessDays = input.slaBusinessDays;
  if (!Number.isFinite(startedAt) || !Number.isFinite(dueAt) || !Number.isFinite(nowMs) || !(dueAt > startedAt)) return null;
  if (typeof slaBusinessDays !== "number" || !Number.isFinite(slaBusinessDays) || !(slaBusinessDays > 0)) return null;
  const ratio = typeof input.warningRatio === "number" && input.warningRatio > 0 && input.warningRatio < 1 ? input.warningRatio : PROVIDER_REVIEW_WARNING_RATIO;
  const elapsedMs = Math.max(0, nowMs - startedAt);
  const state: ProviderReviewDelayState = nowMs > dueAt
    ? "OVERDUE"
    : elapsedMs >= (dueAt - startedAt) * ratio ? "DUE_SOON" : "ON_TRACK";
  return {
    state,
    slaBusinessDays,
    elapsedHours: Math.floor(elapsedMs / HOUR_MS),
    remainingHours: Math.max(0, Math.ceil((dueAt - nowMs) / HOUR_MS)),
    overdueHours: Math.max(0, Math.floor((nowMs - dueAt) / HOUR_MS)),
  };
}

/** Libellé court et lisible du délai, FR ou AR. */
export function describeProviderReviewDelay(delay: ProviderReviewDelay, locale: "fr" | "ar"): { label: string; detail: string } {
  const sla = formatReviewBusinessDays(delay.slaBusinessDays, locale);
  if (locale === "ar") {
    const label = delay.state === "OVERDUE" ? "تجاوز الأجل" : delay.state === "DUE_SOON" ? "الأجل يقترب" : "ضمن الأجل";
    const detail = delay.state === "OVERDUE"
      ? `قيد المراجعة منذ ${delay.elapsedHours} ساعة، أي بتأخر ${delay.overdueHours} ساعة عن الأجل المعلن (${sla}).`
      : `قيد المراجعة منذ ${delay.elapsedHours} ساعة، متبقّي ${delay.remainingHours} ساعة من الأجل المعلن (${sla}).`;
    return { label, detail };
  }
  const label = delay.state === "OVERDUE" ? "Délai dépassé" : delay.state === "DUE_SOON" ? "Échéance proche" : "Dans le délai";
  const detail = delay.state === "OVERDUE"
    ? `En revue depuis ${delay.elapsedHours} h, soit ${delay.overdueHours} h de retard sur le délai annoncé (${sla}).`
    : `En revue depuis ${delay.elapsedHours} h, il reste ${delay.remainingHours} h sur le délai annoncé (${sla}).`;
  return { label, detail };
}

export type ProviderReviewDelaySummary = { underReview: number; dueSoon: number; overdue: number; slaBusinessDays: number | null };
/** Compte les dossiers en revue (ceux dont le délai est calculable) par état de délai. */
export function summarizeProviderReviewDelays(delays: Array<ProviderReviewDelay | null>, slaBusinessDays: number | null = null): ProviderReviewDelaySummary {
  const known = delays.filter((delay): delay is ProviderReviewDelay => delay !== null);
  return {
    underReview: known.length,
    dueSoon: known.filter((delay) => delay.state === "DUE_SOON").length,
    overdue: known.filter((delay) => delay.state === "OVERDUE").length,
    slaBusinessDays: slaBusinessDays ?? known[0]?.slaBusinessDays ?? null,
  };
}
/** Phrase de synthèse affichée au-dessus de la file ; null quand aucun dossier n'est en revue. */
export function describeProviderReviewSummary(summary: ProviderReviewDelaySummary, locale: "fr" | "ar"): string | null {
  if (summary.underReview === 0) return null;
  const sla = summary.slaBusinessDays === null ? null : formatReviewBusinessDays(summary.slaBusinessDays, locale);
  if (locale === "ar") {
    const suffix = sla ? ` (${sla})` : "";
    return summary.overdue > 0
      ? `${summary.underReview} ملف قيد المراجعة، منها ${summary.overdue} تجاوز الأجل المعلن${suffix}.`
      : `${summary.underReview} ملف قيد المراجعة، لا ملف متأخر عن الأجل المعلن${suffix}.`;
  }
  const suffix = sla ? ` (${sla})` : "";
  return summary.overdue > 0
    ? accord(`${summary.underReview} dossier(s) en revue, dont ${summary.overdue} hors du délai annoncé${suffix}.`)
    : accord(`${summary.underReview} dossier(s) en revue, aucun hors du délai annoncé${suffix}.`);
}
