import "server-only";
import { z } from "zod";
import { prediagnosticServiceLabel } from "@/modules/public/data/prediagnostic/service-names";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { needDomains, type NeedQuestionFranchise, type NeedQuestionRow, type NeedServiceChoice, type PendingNeedQuestion } from "./model";

const optionsSchema = z.array(z.object({ fr: z.string(), ar: z.string(), service_code: z.string() }));
const decisionSchema = z.object({ decision: z.enum(["APPROVED", "REJECTED"]), reason: z.string() });
const versionSchema = z.object({
  id: z.string().uuid(), franchise_id: z.string().uuid(), question_key: z.string(), version: z.number().int(),
  domain_id: z.enum(needDomains), question_fr: z.string(), question_ar: z.string(), options: optionsSchema,
  is_retired: z.boolean(), reason: z.string(), proposed_at: z.string(),
  franchise_need_question_decisions: decisionSchema.nullable(),
});
/**
 * The decision is read with its version, in one request. Asking for the decisions by a list of version ids puts every
 * id in the address: past about two hundred versions the gateway refuses it (414) and decided questions look undecided.
 */
const columns = "id,franchise_id,question_key,version,domain_id,question_fr,question_ar,options,is_retired,reason,proposed_at,franchise_need_question_decisions(decision,reason)";

function toRow(version: z.infer<typeof versionSchema>): NeedQuestionRow {
  const decision = version.franchise_need_question_decisions;
  return {
    id: version.id, questionKey: version.question_key, version: version.version, domain: version.domain_id,
    questionFr: version.question_fr, questionAr: version.question_ar,
    options: version.options.map((option) => ({
      fr: option.fr, ar: option.ar, serviceCode: option.service_code,
      serviceFr: prediagnosticServiceLabel(option.service_code, "fr")?.name ?? null, serviceAr: prediagnosticServiceLabel(option.service_code, "ar")?.name ?? null,
    })),
    retired: version.is_retired, reason: version.reason, proposedAt: version.proposed_at,
    decision: decision?.decision ?? null, decisionReason: decision?.reason ?? null,
  };
}

/** Every version the franchise proposed, newest first, with the administrator's decision when there is one; null when unreadable. */
export async function loadNeedQuestions(franchiseId: string): Promise<NeedQuestionRow[] | null> {
  const client = await getSupabaseServerClient();
  const result = await client.from("franchise_need_question_versions").select(columns).eq("franchise_id", franchiseId).order("proposed_at", { ascending: false }).limit(200);
  const versions = z.array(versionSchema).safeParse(result.data ?? []);
  if (result.error || !versions.success) return null;
  return versions.data.map(toRow);
}

/**
 * Published services of the common catalogue, offered when the author ties a situation to a service. Only services the
 * public prediagnostic can name are offered: a need on any other service would not be shown to the client.
 */
export async function loadNeedServices(franchiseId: string): Promise<NeedServiceChoice[]> {
  const client = await getSupabaseServerClient();
  const result = await client.rpc("list_franchise_need_question_services_v1", { p_franchise_id: franchiseId });
  const parsed = z.array(z.object({ library: z.string(), code: z.string(), name_fr: z.string(), name_ar: z.string() })).safeParse(result.data ?? []);
  if (!parsed.success) return [];
  return parsed.data
    .filter((service) => prediagnosticServiceLabel(service.code, "fr") !== null)
    .map((service) => ({ library: service.library, code: service.code, nameFr: service.name_fr, nameAr: service.name_ar }));
}

/** Proposals nobody has decided yet, across franchises (the database lets only Matricia administrators read them all); null when unreadable. */
export async function loadPendingNeedQuestions(): Promise<PendingNeedQuestion[] | null> {
  const client = await getSupabaseServerClient();
  const result = await client.from("franchise_need_question_versions").select(columns).is("franchise_need_question_decisions", null).order("proposed_at", { ascending: true }).limit(300);
  const versions = z.array(versionSchema).safeParse(result.data ?? []);
  if (result.error || !versions.success) return null;
  const pending = versions.data;
  if (!pending.length) return [];
  const ids = [...new Set(pending.map((version) => version.franchise_id))];
  const [franchises, territories] = await Promise.all([
    client.from("franchises").select("id,operator_code,territory_code").in("id", ids),
    client.from("franchise_territory_versions").select("franchise_id,name_fr,name_ar,version").in("franchise_id", ids).order("version", { ascending: true }),
  ]);
  // The latest version of a territory is read last, so it is the one kept.
  const names = new Map((z.array(z.object({ franchise_id: z.string(), name_fr: z.string().nullable(), name_ar: z.string().nullable() })).safeParse(territories.data ?? []).data ?? []).map((row) => [row.franchise_id, row]));
  const known = new Map<string, NeedQuestionFranchise>();
  for (const row of z.array(z.object({ id: z.string(), operator_code: z.string(), territory_code: z.string() })).safeParse(franchises.data ?? []).data ?? []) {
    const name = names.get(row.id);
    known.set(row.id, { operatorCode: row.operator_code, territoryCode: row.territory_code, territoryFr: name?.name_fr ?? null, territoryAr: name?.name_ar ?? null });
  }
  return pending.map((version) => ({ ...toRow(version), franchise: known.get(version.franchise_id) ?? null }));
}
