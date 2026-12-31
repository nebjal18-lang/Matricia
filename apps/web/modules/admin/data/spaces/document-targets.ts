import "server-only";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { actorOrganizationLabel } from "./actor-presentation";
import type { SpaceSnapshot } from "./space-data";
import { formatCivilDay } from "@/modules/shared/lib/format/display";
import { localizeStatus } from "./view-model";

export type DocumentTargetGroup = "COMPLIANCE_CASE" | "SERVICE_REQUEST" | "CONTRACT_VERSION" | "MISSION";
export type DocumentTarget = { group: DocumentTargetGroup; id: string; label: string };

const complianceCases = z.array(z.object({ id: z.string().uuid(), status: z.string(), created_at: z.string() }));
const versions = z.array(z.object({ id: z.string().uuid(), contract_id: z.string().uuid(), version: z.number().int() }));

/** The records of one company a document of that company can be attached to, called by their names. */
export async function loadDocumentTargets(locale: Locale, organizationId: string | undefined, supervision: SpaceSnapshot["supervision"]): Promise<DocumentTarget[]> {
  if (!organizationId) return [];
  const ar = locale === "ar";
  const dated = (day: string) => (ar ? `بتاريخ ${formatCivilDay(day.slice(0, 10), locale)}` : `du ${formatCivilDay(day.slice(0, 10), locale)}`);
  const requests = (supervision?.requests ?? []).filter((item) => item.organization_id === organizationId).slice(0, 100).map((item): DocumentTarget => {
    const title = (ar ? item.title_ar || item.title_fr : item.title_fr || item.title_ar) || (ar ? item.domain_label_ar || item.domain_label_fr : item.domain_label_fr || item.domain_label_ar);
    return { group: "SERVICE_REQUEST", id: item.id, label: `${title || (ar ? "طلب" : "Demande")} — ${dated(item.created_at)}` };
  });
  const missions = (supervision?.missions ?? []).filter((item) => item.client_organization_id === organizationId);
  const missionTargets = missions.slice(0, 100).map((item): DocumentTarget => ({ group: "MISSION", id: item.id, label: `${ar ? "مع" : "Avec"} ${actorOrganizationLabel(item.provider_name, locale)} — ${localizeStatus(item.status, locale)}` }));
  try {
    const client = await getSupabaseServerClient();
    const providerOf = new Map(missions.map((item) => [item.contract_id, item.provider_name] as const));
    const contractIds = [...providerOf.keys()].slice(0, 100);
    const [caseResult, versionResult] = await Promise.all([
      client.from("client_compliance_cases").select("id,status,created_at").eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(20),
      contractIds.length ? client.from("contract_versions").select("id,contract_id,version").in("contract_id", contractIds).order("version", { ascending: false }).limit(200) : Promise.resolve({ data: [], error: null }),
    ]);
    const cases = caseResult.error ? null : complianceCases.safeParse(caseResult.data);
    const contracts = versionResult.error ? null : versions.safeParse(versionResult.data);
    return [
      ...(cases?.success ? cases.data.map((item): DocumentTarget => ({ group: "COMPLIANCE_CASE", id: item.id, label: `${ar ? "ملف المطابقة" : "Dossier de conformité"} ${dated(item.created_at)} — ${localizeStatus(item.status, locale)}` })) : []),
      ...requests,
      ...(contracts?.success ? contracts.data.map((item): DocumentTarget => ({ group: "CONTRACT_VERSION", id: item.id, label: `${ar ? "العقد مع" : "Contrat avec"} ${actorOrganizationLabel(providerOf.get(item.contract_id) ?? "", locale)} — ${ar ? "النسخة" : "version"} ${item.version}` })) : []),
      ...missionTargets,
    ];
  } catch {
    return [...requests, ...missionTargets];
  }
}
