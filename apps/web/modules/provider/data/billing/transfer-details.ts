import { buildMatriciaTransferDetails, type MatriciaTransferDetails } from "@/modules/shared/lib/platform-configuration/bank-details";
import { loadActiveCompanyProfile } from "@/modules/shared/lib/platform-configuration/repository";

/**
 * Coordonnées de virement de Matricia, lues dans la configuration d'entreprise approuvée.
 * À appeler seulement après l'autorisation du prestataire sur son espace de facturation.
 * Renvoie null si la configuration est absente, incomplète ou illisible : l'écran n'affiche alors aucune valeur inventée.
 */
export async function loadMatriciaTransferDetails(load: () => Promise<Record<string, string> | null> = loadActiveCompanyProfile): Promise<MatriciaTransferDetails | null> {
  try {
    return buildMatriciaTransferDetails(await load());
  } catch {
    return null;
  }
}
