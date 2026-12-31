import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";
import { AdminStep2Gate } from "@/modules/admin/ui/admin-step2-gate";
import { collectOperationPages } from "@/modules/franchise/data/operations/paging";
import { franchiseOperatorLabel,franchiseTerritoryLabel } from "@/modules/admin/data/spaces/franchise-presentation";
import { FollowupRulesBoard } from "@/modules/admin/screens/relances-franchise/rules-board";
import { Decision } from "@/modules/franchise/screens/relances/panel";
import { getFollowupMessages } from "@/modules/franchise/screens/relances/messages";

const policy = z.object({
  id:z.string().uuid(), status:z.enum(["PENDING_APPROVAL","ACTIVE"]), version:z.number().int().positive(), proposed_by:z.string().uuid(),
  eligible_stages:z.array(z.string()), reminder_delays_minutes:z.array(z.number().int()),
  retry_delays_minutes:z.array(z.number().int()), maximum_attempts:z.number().int(),
  maximum_reminders_per_7_days:z.number().int(), lease_seconds:z.number().int(),
  effective_from:z.string(), effective_until:z.string().nullable(), change_reason:z.string(),
  franchises:z.object({operator_code:z.string(),territory_code:z.string(),
    franchise_territory_versions:z.array(z.object({territory_code:z.string(),name_fr:z.string(),name_ar:z.string(),version:z.number()})).default([])}),
});

export default async function FranchiseFollowupReviewPage({params}:{params:Promise<{locale:string}>}) {
  const {locale}=await params;if(!isLocale(locale))notFound();const ar=locale==="ar";
  const context=await sensitivePageContext({locale,path:"relances-franchise",active:"actors",roles:["SUPER_ADMIN","MATRICIA_ADMIN"],
    title:ar?"تذكيرات الامتيازات":"Relances des franchises",
    lead:ar?"كل امتياز يقترح وتيرة تذكير للدعوات التي بقيت دون جواب. أنتم تعتمدونها هنا.":"Chaque franchise propose à quel rythme rappeler ses invitations restées sans réponse. Vous l’approuvez ici."});
  if(context.status==="blocked")return context.view;
  const result=await collectOperationPages((from,to)=>context.access.client.from("franchise_followup_policy_versions")
    .select("id,status,version,proposed_by,eligible_stages,reminder_delays_minutes,retry_delays_minutes,maximum_attempts,maximum_reminders_per_7_days,lease_seconds,effective_from,effective_until,change_reason,franchises(operator_code,territory_code,franchise_territory_versions(territory_code,name_fr,name_ar,version))")
    .in("status",["PENDING_APPROVAL","ACTIVE"]).order("created_at").order("id").range(from,to));
  const rows=z.array(policy).safeParse(result.data),m=getFollowupMessages(locale);
  if(result.error||!rows.success)return context.wrap(<WorkspaceFailure locale={locale} reason={result.error?"QUERY_FAILED":"INVALID_RESPONSE"} returnPath={context.selfPath}/>);
  const rules=rows.data.map(row=>{const versions=row.franchises.franchise_territory_versions.map(item=>({code:item.territory_code,name:ar?item.name_ar:item.name_fr,version:item.version}));
    return{id:row.id,status:row.status,version:row.version,reason:row.change_reason,stages:row.eligible_stages,reminders:row.reminder_delays_minutes,retries:row.retry_delays_minutes,
      attempts:row.maximum_attempts,weekly:row.maximum_reminders_per_7_days,from:row.effective_from,until:row.effective_until,
      place:`${franchiseOperatorLabel(row.franchises.operator_code,locale)} · ${franchiseTerritoryLabel({territoryCode:row.franchises.territory_code,territoryVersions:versions},locale)}`};});
  const own=new Set(rows.data.filter(row=>row.proposed_by===context.access.userId).map(row=>row.id));
  return context.wrap(<div className="client-page">
    <FollowupRulesBoard locale={locale} rules={rules} decision={rule=>own.has(rule.id)
      ?<p role="note" className="client-access-note">{ar?"اقترحتم هذه القاعدة: يجب أن يراجعها مسؤول آخر.":"Vous avez proposé cette règle : un autre administrateur doit la revoir."}</p>
      :<Decision id={rule.id} locale={locale} m={m} keyValue={randomUUID()}/>}/>
    <AdminStep2Gate locale={locale} current="relances"/>
  </div>);
}
