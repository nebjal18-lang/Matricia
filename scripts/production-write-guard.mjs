/**
 * Quand supabase/project-metadata.json déclare que le projet distant contient la production,
 * aucune écriture ne part vers lui sans une autorisation donnée sur la ligne de commande.
 * L'autorisation est lue dans process.env seulement : .env.local ne peut pas l'accorder en permanence.
 * La base Docker locale n'est pas concernée.
 */
export function assertProductionWriteAllowed(metadata, targets, shell = process.env) {
  if (metadata?.holds_production_data !== true) return;
  const reference = String(metadata.project_ref ?? "");
  const remote = reference !== "" && targets.some((target) => String(target ?? "").includes(reference));
  if (!remote || shell.MATRICIA_ALLOW_PRODUCTION_WRITE === reference) return;
  throw new Error(`PRODUCTION_WRITE_REFUSED: le projet distant contient la production. Utiliser la base locale, ou relancer avec MATRICIA_ALLOW_PRODUCTION_WRITE=${reference} après autorisation explicite.`);
}
