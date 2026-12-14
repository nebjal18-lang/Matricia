// Délai de revue d'un dossier sous-traitant (plan de correction globale 4.6).
// Calcul pur : l'instant de référence est fourni par l'appelant (pas d'horloge cachée), pour un rendu
// identique côté serveur et côté client et des tests déterministes.

import { PROVIDER_REVIEW_SLA_HOURS, PROVIDER_REVIEW_WARNING_RATIO } from "@/modules/shared/lib/provider-review-sla";

export { PROVIDER_REVIEW_SLA_HOURS, PROVIDER_REVIEW_WARNING_RATIO };

const HOUR_MS = 3_600_000;

export type ProviderReviewDelayState = "ON_TRACK" | "DUE_SOON" | "OVERDUE";

export type ProviderReviewDelay = {
  state: ProviderReviewDelayState;
  slaHours: number;
  /** Heures entières écoulées depuis le début de la revue (jamais négatif). */
  elapsedHours: number;
  /** Heures entières restantes avant la fin du délai annoncé ; 0 une fois le délai dépassé. */
  remainingHours: number;
  /** Heures entières de dépassement du délai annoncé ; 0 tant que le délai court. */
  overdueHours: number;
};

/**
 * État du délai de revue d'un dossier. Retourne null quand le dossier n'est pas en revue ou que la date
 * de début est absente ou illisible : aucun indicateur n'est alors affiché plutôt qu'une valeur inventée.
 */
export function providerReviewDelay(input: {
  companyStatus: string;
  reviewRequestedAt: string | null | undefined;
  now: Date;
  slaHours?: number;
}): ProviderReviewDelay | null {
  if (input.companyStatus !== "UNDER_REVIEW" || !input.reviewRequestedAt) return null;
  const startedAt = Date.parse(input.reviewRequestedAt);
  const nowMs = input.now.getTime();
  const slaHours = input.slaHours ?? PROVIDER_REVIEW_SLA_HOURS;
  if (!Number.isFinite(startedAt) || !Number.isFinite(nowMs) || !(slaHours > 0)) return null;
  const elapsedMs = Math.max(0, nowMs - startedAt);
  const slaMs = slaHours * HOUR_MS;
  const state: ProviderReviewDelayState = elapsedMs > slaMs
    ? "OVERDUE"
    : elapsedMs >= slaMs * PROVIDER_REVIEW_WARNING_RATIO ? "DUE_SOON" : "ON_TRACK";
  return {
    state,
    slaHours,
    elapsedHours: Math.floor(elapsedMs / HOUR_MS),
    remainingHours: Math.max(0, Math.ceil((slaMs - elapsedMs) / HOUR_MS)),
    overdueHours: Math.max(0, Math.floor((elapsedMs - slaMs) / HOUR_MS)),
  };
}

/** Libellé court et lisible du délai, FR ou AR. */
export function describeProviderReviewDelay(delay: ProviderReviewDelay, locale: "fr" | "ar"): { label: string; detail: string } {
  const sla = delay.slaHours;
  if (locale === "ar") {
    const label = delay.state === "OVERDUE" ? "تجاوز الأجل" : delay.state === "DUE_SOON" ? "الأجل يقترب" : "ضمن الأجل";
    const detail = delay.state === "OVERDUE"
      ? `قيد المراجعة منذ ${delay.elapsedHours} ساعة، أي بتأخر ${delay.overdueHours} ساعة عن الأجل المعلن (${sla} ساعة).`
      : `قيد المراجعة منذ ${delay.elapsedHours} ساعة، متبقّي ${delay.remainingHours} ساعة من الأجل المعلن (${sla} ساعة).`;
    return { label, detail };
  }
  const label = delay.state === "OVERDUE" ? "Délai dépassé" : delay.state === "DUE_SOON" ? "Échéance proche" : "Dans le délai";
  const detail = delay.state === "OVERDUE"
    ? `En revue depuis ${delay.elapsedHours} h, soit ${delay.overdueHours} h de retard sur le délai annoncé (${sla} h).`
    : `En revue depuis ${delay.elapsedHours} h, il reste ${delay.remainingHours} h sur le délai annoncé (${sla} h).`;
  return { label, detail };
}

export type ProviderReviewDelaySummary = { underReview: number; dueSoon: number; overdue: number; slaHours: number };

/** Compte les dossiers en revue (ceux dont le délai est calculable) par état de délai. */
export function summarizeProviderReviewDelays(delays: Array<ProviderReviewDelay | null>, slaHours: number = PROVIDER_REVIEW_SLA_HOURS): ProviderReviewDelaySummary {
  const known = delays.filter((delay): delay is ProviderReviewDelay => delay !== null);
  return {
    underReview: known.length,
    dueSoon: known.filter((delay) => delay.state === "DUE_SOON").length,
    overdue: known.filter((delay) => delay.state === "OVERDUE").length,
    slaHours,
  };
}

/** Phrase de synthèse affichée au-dessus de la file ; null quand aucun dossier n'est en revue. */
export function describeProviderReviewSummary(summary: ProviderReviewDelaySummary, locale: "fr" | "ar"): string | null {
  if (summary.underReview === 0) return null;
  if (locale === "ar") {
    return summary.overdue > 0
      ? `${summary.underReview} ملف قيد المراجعة، منها ${summary.overdue} تجاوز الأجل المعلن (${summary.slaHours} ساعة).`
      : `${summary.underReview} ملف قيد المراجعة، لا ملف متأخر عن الأجل المعلن (${summary.slaHours} ساعة).`;
  }
  return summary.overdue > 0
    ? `${summary.underReview} dossier(s) en revue, dont ${summary.overdue} hors du délai annoncé (${summary.slaHours} h).`
    : `${summary.underReview} dossier(s) en revue, aucun hors du délai annoncé (${summary.slaHours} h).`;
}
