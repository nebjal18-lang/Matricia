// Délai de revue d'un dossier société sous-traitant (plan de correction globale 4.6).
// La valeur annoncée (jours ouvrés, seuil d'échéance proche, jours fériés) est administrée en base par
// versions (fonction set_provider_review_sla_v1) et l'échéance de chaque dossier est calculée côté base :
// aucune valeur de délai n'est codée ici.
/** Part du délai écoulée à partir de laquelle un dossier est signalé « échéance proche » quand la base ne la fournit pas. */
export const PROVIDER_REVIEW_WARNING_RATIO = 0.75;

/** Nombre de jours ouvrés, en toutes lettres selon la langue (accord du pluriel arabe compris). */
export function formatReviewBusinessDays(days: number, locale: "fr" | "ar"): string {
  if (locale === "fr") return days === 1 ? "1 jour ouvré" : `${days} jours ouvrés`;
  if (days === 1) return "يوم عمل واحد";
  if (days === 2) return "يومَا عمل";
  return days >= 3 && days <= 10 ? `${days} أيام عمل` : `${days} يوم عمل`;
}
