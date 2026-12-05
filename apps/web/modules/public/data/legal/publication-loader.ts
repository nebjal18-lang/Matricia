import "server-only";
import { resolveLegalPublication, type LegalPublication } from "./publication";

/** Server loader: never throws; an unreachable configuration falls back to env and the sample. */
export async function loadLegalPublication(env: Record<string, string | undefined> = process.env): Promise<LegalPublication> {
  let company: { revisionId: string; settings: Record<string, string> } | null = null;
  if (env.SUPABASE_SERVICE_ROLE_KEY && env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const { loadActiveCompanyRevision } = await import("@/modules/shared/lib/platform-configuration/repository");
      company = await loadActiveCompanyRevision();
    } catch {
      company = null;
    }
  }
  return resolveLegalPublication({ company, env });
}
