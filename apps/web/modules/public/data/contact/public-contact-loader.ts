import "server-only";
import { buildPublicContact, type PublicContact } from "./public-contact";

/** Ne lève jamais d'erreur : sans configuration approuvée ou service injoignable, la page n'affiche aucune coordonnée. */
export async function loadPublicContact(env: Record<string, string | undefined> = process.env): Promise<PublicContact | null> {
  if (!env.SUPABASE_SERVICE_ROLE_KEY || !env.NEXT_PUBLIC_SUPABASE_URL) return null;
  try {
    const { loadActiveCompanyProfile } = await import("@/modules/shared/lib/platform-configuration/repository");
    return buildPublicContact(await loadActiveCompanyProfile());
  } catch {
    return null;
  }
}
