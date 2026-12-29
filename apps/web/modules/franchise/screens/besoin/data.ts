import "server-only";
import { z } from "zod";
import { prediagnosticServiceLabel } from "@/modules/public/data/prediagnostic/service-names";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { needDomains, type NeedQuestionRow, type NeedServiceChoice, type PendingNeedQuestion } from "./model";

const optionsSchema = z.array(z.object({ fr: z.string(), ar: z.string(), service_code: z.string() }));
const versionSchema = z.object({
  id: z.string().uuid(), franchise_id: z.string().uuid(), question_key: z.string(), version: z.number().int(),
  domain_id: z.enum(needDomains), question_fr: z.string(), question_ar: z.string(), options: optionsSchema,
  is_retired: z.boolean(), reason: z.string(), proposed_at: z.string(),
});
const decisionSchema = z.object({ version_id: z.string().uuid(), decision: z.enum(["APPROVED", "REJECTED"]), reason: z.string() });
const columns = "id,franchise_id,question_key,version,domain_id,question_fr,question_ar,options,is_retired,reason,proposed_at";

type Client = Awaited<ReturnType<typeof getSupabaseServerClient>>;

function toRow(version: z.infer<typeof versionSchema>, decisions: Map<string, z.infer<typeof decisionSchema>>): NeedQuestionRow {
  const decision = decisions.get(version.id);
  return {
    id: version.id, questionKey: version.question_key, version: version.version, domain: version.domain_id,
    questionFr: version.question_fr, questionAr: version.question_ar,
    options: version.options.map((option) => ({ fr: option.fr, ar: option.ar, serviceCode: option.service_code })),
    retired: version.is_retired, reason: version.reason, proposedAt: version.proposed_at,
    decision: decision?.decision ?? null, decisionReason: decision?.reason ?? null,
  };
}

async function decisionsFor(client: Client, ids: string[]) {
  const map = new Map<string, z.infer<typeof decisionSchema>>();
  if (!ids.length) return map;
  const result = await client.from("franchise_need_question_decisions").select("version_id,decision,reason").in("version_id", ids);
  for (const row of z.array(decisionSchema).safeParse(result.data ?? []).data ?? []) map.set(row.version_id, row);
  return map;
}

/** Every version the franchise proposed, newest first, with the administrator's decision when there is one. */
export async function loadNeedQuestions(franchiseId: string): Promise<NeedQuestionRow[]> {
  const client = await getSupabaseServerClient();
  const result = await client.from("franchise_need_question_versions").select(columns).eq("franchise_id", franchiseId).order("proposed_at", { ascending: false }).limit(200);
  const versions = z.array(versionSchema).safeParse(result.data ?? []);
  if (result.error || !versions.success) return [];
  const decisions = await decisionsFor(client, versions.data.map((version) => version.id));
  return versions.data.map((version) => toRow(version, decisions));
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

/** Proposals nobody has decided yet, across franchises (the database lets only Matricia administrators read them all). */
export async function loadPendingNeedQuestions(): Promise<PendingNeedQuestion[]> {
  const client = await getSupabaseServerClient();
  const result = await client.from("franchise_need_question_versions").select(columns).order("proposed_at", { ascending: true }).limit(300);
  const versions = z.array(versionSchema).safeParse(result.data ?? []);
  if (result.error || !versions.success || !versions.data.length) return [];
  const decisions = await decisionsFor(client, versions.data.map((version) => version.id));
  const pending = versions.data.filter((version) => !decisions.has(version.id));
  if (!pending.length) return [];
  const franchises = await client.from("franchises").select("id,operator_code,territory_code").in("id", [...new Set(pending.map((version) => version.franchise_id))]);
  const labels = new Map<string, string>();
  for (const row of z.array(z.object({ id: z.string(), operator_code: z.string().nullable(), territory_code: z.string().nullable() })).safeParse(franchises.data ?? []).data ?? []) {
    labels.set(row.id, [row.operator_code, row.territory_code].filter(Boolean).join(" · ") || row.id.slice(0, 8));
  }
  return pending.map((version) => ({ ...toRow(version, decisions), franchiseLabel: labels.get(version.franchise_id) ?? version.franchise_id.slice(0, 8) }));
}
