import { loadFranchiseServiceNames, type FranchiseServiceNames } from "./service-names";
import { classifyAuthReadFailure } from "@/modules/shared/lib/auth/read-failure";
import { supervisionMetrics,type FranchiseSupervisionMetrics } from "../spaces/metrics";
import { providerDossiers,type ProviderDossier } from "../network/provider-dossier";
import { z } from "zod";
import { collectOperationPages } from "./paging";
import { librarySnapshot } from "./library-snapshot";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

const id = z.string().uuid();

export type FranchiseOperationsSnapshot = {
  permissions?:{canDecideQualifications:boolean;canMaintainDefinitions:boolean;canInstructDisputes:boolean;canProposeVolume:boolean};
  providerDossiers?:ProviderDossier[];
  metrics?:FranchiseSupervisionMetrics|null;
  requests: Array<{ id: string; status: string; title: string; urgency: string | null }>;
  matching: Array<{ id: string; requestId: string; eligible: boolean; scoreBps: number }>;
  quotes: Array<{ id: string; requestId: string; status: string; totalMinor: string | null; currency: string | null }>;
  missions: Array<{ id: string; status: string; startedAt: string | null }>;
  anomalies: Array<{ id: string; titleFr: string; titleAr: string; severity: string; status: string; code: string; blocking: boolean }>;
  recommendations: Array<{ id: string; titleFr: string; titleAr: string; priority: number; serviceId: string | null; serviceCode: string | null; solutionLevel: string }>;
  opportunities: Array<{ id: string; status: string; priority: number; serviceId: string | null; serviceCode: string | null; solutionLevel: string }>;
  qualifications: Array<{ id: string; serviceId: string; serviceCode: string | null; status: string; rowVersion?: number }>;
  capacities: Array<{ id: string; serviceId: string | null; status: string; availableUnits: number | null }>;
  documents: Array<{ id: string; kind: string; code: string; status: string }>;
  threads: Array<{ id: string; subject: string; status: string }>;
  members: Array<{ id: string; status: string; roles: string[] }>;
  disputes: Array<{ id: string; status: string; urgency: string; obligationKey: string }>;
  skus: Array<{ id: string; code: string; status: string; serviceId: string }>;
  anomalyDefinitions?: Array<{ id: string; titleFr: string; titleAr: string; severity: string; status: string }>;
  riskDefinitions?: Array<{ id: string; titleFr: string; titleAr: string; criticality: string; status: string }>;
  recommendationDefinitions?: Array<{ id: string; titleFr: string; titleAr: string; solutionLevel: string; serviceId: string }>;
  volumeProposals?: Array<{ id: string; skuId: string; status: string; paymentModel: string }>;
  serviceNames?: FranchiseServiceNames;
};

function rows<T>(schema: z.ZodType<T>, value: unknown): T[] {
  const parsed = z.array(schema).safeParse(value);
  if(!parsed.success)throw new Error("FRANCHISE_OPERATIONS_INVALID_RESPONSE");
  return parsed.data;
}

export async function loadFranchiseOperations(input: { libraryId: string; operatorOrganizationId?: string | null | undefined;franchiseId?:string|null|undefined }): Promise<FranchiseOperationsSnapshot> {
  if (!id.safeParse(input.libraryId).success || !id.safeParse(input.franchiseId).success) throw new Error("FRANCHISE_OPERATIONS_SCOPE_REQUIRED");
  const client = await getSupabaseServerClient();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) throw new Error(classifyAuthReadFailure(authError)==="UNAUTHENTICATED"?"FRANCHISE_OPERATIONS_UNAUTHENTICATED":"FRANCHISE_OPERATIONS_AUTH_UNAVAILABLE");
  if (!auth.user) throw new Error("FRANCHISE_OPERATIONS_UNAUTHENTICATED");
  const[dossiersResult,metricsResult,missionResult,permissionsResult]=await Promise.all([client.rpc("franchise_provider_dossiers",{p_franchise_id:input.franchiseId}),client.rpc("franchise_supervision_metrics",{p_franchise_id:input.franchiseId}),client.rpc("franchise_operational_missions_v1",{p_franchise_id:input.franchiseId}),client.rpc("franchise_operation_permissions_v1",{p_franchise_id:input.franchiseId})]);
  const metrics=metricsResult.data?supervisionMetrics.safeParse(metricsResult.data):null;
  if(metricsResult.error||!metrics?.success||metrics.data.libraryId!==input.libraryId||metrics.data.franchiseId!==input.franchiseId)throw new Error("FRANCHISE_METRICS_UNAVAILABLE");
  const permissions=z.object({franchiseId:id,libraryId:id,canDecideQualifications:z.boolean(),canMaintainDefinitions:z.boolean(),canInstructDisputes:z.boolean(),canProposeVolume:z.boolean()}).safeParse(permissionsResult.data);
  if(permissionsResult.error||!permissions.success||permissions.data.libraryId!==input.libraryId||permissions.data.franchiseId!==input.franchiseId)throw new Error("FRANCHISE_PERMISSIONS_UNAVAILABLE");
  const missionSnapshot=z.object({complete:z.literal(true),libraryId:id,franchiseId:id,missions:z.array(z.object({id,status:z.string(),started_at:z.string().nullable()}))}).safeParse(missionResult.data);
  if(missionResult.error||!missionSnapshot.success||missionSnapshot.data.libraryId!==input.libraryId||missionSnapshot.data.franchiseId!==input.franchiseId)throw new Error("FRANCHISE_MISSIONS_UNAVAILABLE");
  const dossiers=providerDossiers.safeParse(dossiersResult.data);
  if(dossiersResult.error||!dossiers.success)throw new Error("FRANCHISE_PROVIDER_DOSSIERS_UNAVAILABLE");
  // One database read for the whole mandated library: access is checked once, with no row limit.
  const [snapshotResult, membersResult, serviceNames] = await Promise.all([
    client.rpc("franchise_operations_snapshot_v1", { p_franchise_id: input.franchiseId }),
    input.operatorOrganizationId
      ? collectOperationPages((from,to)=>client.from("organization_memberships").select("id,status,organization_member_roles(role_code,revoked_at)").eq("organization_id", input.operatorOrganizationId).eq("status", "ACTIVE").order("id").range(from,to))
      : Promise.resolve({ data: [], error: null }),
    loadFranchiseServiceNames(client, input.libraryId),
  ]);
  if(snapshotResult.error||membersResult.error)throw new Error("FRANCHISE_OPERATIONS_QUERY_FAILED");
  const snapshot=librarySnapshot.safeParse(snapshotResult.data);
  if(!snapshot.success||snapshot.data.libraryId!==input.libraryId||snapshot.data.franchiseId!==input.franchiseId)throw new Error("FRANCHISE_OPERATIONS_INVALID_RESPONSE");
  const library=snapshot.data;
  return {
    permissions:permissions.data,
    providerDossiers:dossiers.data,
    metrics:metrics?.success?metrics.data:null,
    requests: library.requests,
    matching: library.matching,
    quotes: library.quotes,
    missions: missionSnapshot.data.missions.map((item) => ({
      id: item.id,
      status: item.status,
      startedAt: item.started_at,
    })),
    anomalies: library.anomalies,
    recommendations: library.recommendations,
    opportunities: library.opportunities,
    qualifications: dossiers.data.flatMap(provider=>provider.qualifications.map(item=>({id:item.id,serviceId:item.serviceId,serviceCode:item.serviceCode,status:item.status,rowVersion:item.rowVersion}))),
    capacities: dossiers.data.flatMap(provider=>provider.capacities.map(item=>({id:item.id,serviceId:item.serviceId,status:item.status,availableUnits:item.availableUnits}))),
    documents: dossiers.data.flatMap(provider=>provider.documents.map(document=>({id:document.id,kind:document.kind,code:document.code,status:document.status}))),
    threads: library.threads,
    members: rows(z.object({
      id,
      status: z.string(),
      organization_member_roles: z.array(z.object({ role_code: z.string(), revoked_at: z.string().nullable() })).optional(),
    }), membersResult.data).map((item) => ({
      id: item.id,
      status: item.status,
      roles: (item.organization_member_roles ?? []).filter((role) => role.revoked_at === null).map((role) => role.role_code),
    })),
    disputes: library.disputes,
    skus: library.skus,
    anomalyDefinitions: library.anomalyDefinitions,
    riskDefinitions: library.riskDefinitions,
    recommendationDefinitions: library.recommendationDefinitions,
    volumeProposals: library.volumeProposals,
    serviceNames,
  };
}
