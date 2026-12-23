// Délai annoncé au sous-traitant pour la revue de son dossier société (plan de correction globale 4.6).
// Lu en base (version en vigueur, administrée par les administrateurs) ; null quand la valeur est illisible :
// aucun délai n'est alors annoncé plutôt qu'une valeur inventée.
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const policy = z.object({ business_days: z.number().int().min(1).max(30) });

export async function loadProviderReviewSlaBusinessDays(): Promise<number | null> {
  try {
    const client = await getSupabaseServerClient();
    const response = await client.rpc("get_provider_review_sla_v1");
    if (response.error) return null;
    const parsed = policy.safeParse(response.data);
    return parsed.success ? parsed.data.business_days : null;
  } catch {
    return null;
  }
}
