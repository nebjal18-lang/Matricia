// Délai de revue d'un dossier société sous-traitant : une seule valeur pour l'annonce faite au
// sous-traitant et pour le suivi en administration (plan de correction globale 4.6).

/** Délai annoncé pour la revue du dossier société, en heures calendaires. */
export const PROVIDER_REVIEW_SLA_HOURS = 48;
/** Part du délai écoulée à partir de laquelle le dossier est signalé « échéance proche ». */
export const PROVIDER_REVIEW_WARNING_RATIO = 0.75;
