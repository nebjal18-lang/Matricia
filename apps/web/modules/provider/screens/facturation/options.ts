import { z } from "zod";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { loadSnapshotServiceNames,missionNameFromSnapshot } from "@/modules/provider/data/missions/names";
import { readAllPages,readRelatedPages } from "@/modules/shared/lib/data/read-pages";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
const row=z.object({id:z.string().uuid(),contract_version_id:z.string().uuid(),status:z.string(),started_at:z.string().nullable(),contract_versions:z.object({currency:z.string().regex(/^[A-Z]{3}$/),request_snapshot:z.record(z.string(),z.unknown())})});
export type MissionOption={id:string;title:string;label:string;currency?:string;client?:string|null};
const party=z.array(z.object({contract_version_id:z.string().uuid(),legal_snapshot:z.record(z.string(),z.unknown()).nullable()}));
export async function loadBillingMissionOptions(organizationId:string,locale:"fr"|"ar"):Promise<MissionOption[]>{
 if(!z.string().uuid().safeParse(organizationId).success)return[];
 const client=await getSupabaseServerClient();
 const result=await readAllPages((from,to)=>client.from("missions").select("id,contract_version_id,status,started_at,contract_versions!missions_contract_version_id_fkey(currency,request_snapshot)").eq("provider_organization_id",organizationId).not("status","in","(PLANNED,CANCELLED)").order("updated_at",{ascending:false}).order("id").range(from,to));
 const parsed=z.array(row).safeParse(result.data);if(result.error||!parsed.success)return[];
 const services=await loadSnapshotServiceNames(client,parsed.data.map(mission=>mission.contract_versions.request_snapshot),locale);
 // The client's name comes from the signed parties; an unreadable list only removes the names.
 const parties=parsed.data.length?await readRelatedPages([...new Set(parsed.data.map(mission=>mission.contract_version_id))],(ids,from,to)=>client.from("contract_parties").select("contract_version_id,legal_snapshot").eq("party_role","CLIENT").in("contract_version_id",ids).order("contract_version_id").range(from,to)):null;
 const named=party.safeParse(parties?.data??[]);
 const clients=new Map(named.success?named.data.map(item=>[item.contract_version_id,item.legal_snapshot?.display_name??item.legal_snapshot?.legal_name]as const):[]);
 return parsed.data.map((mission,index)=>{const partyName=clients.get(mission.contract_version_id);const title=missionNameFromSnapshot(mission.contract_versions.request_snapshot,services)??`${locale==="ar"?"المهمة":"Mission"} ${index+1}`;return{id:mission.id,title,client:typeof partyName==="string"&&partyName.trim()?partyName.trim():null,currency:mission.contract_versions.currency,label:`${title} · ${workflowStatusLabel(mission.status,locale)} · ${mission.contract_versions.currency}`};});
}
