import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), getUser: vi.fn(), rpc:vi.fn() }));

vi.mock("@/modules/shared/lib/supabase/server", () => ({
  getSupabaseServerClient: async () => ({ auth: { getUser: mocks.getUser }, from: mocks.from, rpc:mocks.rpc }),
}));

import { loadFranchiseOperations } from "./repository";

const libraryId = "22222222-2222-4222-8222-222222222222";
const requestId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const franchiseId="33333333-3333-4333-8333-333333333333";
const currentVersionId="77777777-7777-4777-8777-777777777777";
const permissions={franchiseId,libraryId,canDecideQualifications:true,canMaintainDefinitions:true,canInstructDisputes:true,canProposeVolume:true};
const metrics={methodologyVersion:"FRANCHISE_SUPERVISION_V1",grain:"LIBRARY_ALL_HISTORY",libraryId,franchiseId,asOf:"2026-11-03T00:00:00Z",requestCount:0,conversionDenominator:0,convertedRequests:0,missionCount:0,completedMissions:0,capacityProviders:0,availableProviders:0,responseAverageSeconds:null,qualitySnapshot:null,byService:[],byProvider:[]};
const serviceId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

function chain(data: unknown[]) {
  const value = {
    select: vi.fn(() => value),
    eq: vi.fn(() => value),
    order: vi.fn(() => value),
    range: vi.fn(async (from:number,to:number) => ({ data:data.slice(from,to+1), error: null })),
  };
  return value;
}

const empty={complete:true,franchiseId,libraryId,requests:[],matching:[],quotes:[],anomalies:[],recommendations:[],opportunities:[],threads:[],skus:[],disputes:[],anomalyDefinitions:[],riskDefinitions:[],recommendationDefinitions:[],volumeProposals:[]};
const missions={complete:true,libraryId,franchiseId,missions:[]};
function database(overrides:Record<string,unknown>={}){
  const answers:Record<string,unknown>={franchise_operation_permissions_v1:permissions,franchise_supervision_metrics:metrics,franchise_operational_missions_v1:missions,franchise_provider_dossiers:[],franchise_operations_snapshot_v1:empty,...overrides};
  mocks.rpc.mockImplementation(async(name:string)=>({error:null,data:answers[name]}));
}

describe("franchise operations repository", () => {
  beforeEach(()=>{vi.clearAllMocks();database();mocks.from.mockImplementation(()=>chain([]));});
  const signedIn=()=>mocks.getUser.mockResolvedValue({ data: { user: { id: "11111111-1111-4111-8111-111111111111" } } });

  it("ne charge rien hors session", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    await expect(loadFranchiseOperations({ libraryId, franchiseId })).rejects.toThrow("FRANCHISE_OPERATIONS_UNAUTHENTICATED");
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("lit la bibliothèque mandatée en un seul appel, sans table métier lue ligne par ligne", async () => {
    signedIn();
    const requests=Array.from({length:6000},(_,index)=>({id:`aaaaaaaa-aaaa-4aaa-8aaa-${String(index).padStart(12,"0")}`,status:"MATCHING",title:"IT_BACKUP",urgency:"HIGH"}));
    database({franchise_operations_snapshot_v1:{...empty,requests,quotes:[{id:serviceId,requestId,status:"SUBMITTED",totalMinor:"125000",currency:"MAD"}]}});
    const snapshot = await loadFranchiseOperations({ libraryId, franchiseId });
    expect(snapshot.requests).toHaveLength(6000);
    expect(snapshot.quotes[0]).toMatchObject({ totalMinor: "125000", currency: "MAD", requestId });
    expect(mocks.rpc).toHaveBeenCalledWith("franchise_operations_snapshot_v1",{p_franchise_id:franchiseId});
    expect(mocks.rpc).toHaveBeenCalledWith("franchise_operational_missions_v1",{p_franchise_id:franchiseId});
    // Only the catalogue is read besides, for the names of the services; no business table.
    expect(mocks.from.mock.calls.flat()).toEqual(["catalog_service_versions"]);
    expect(JSON.stringify(snapshot)).not.toMatch(/Hatim|Jalil-NEOXA|50\s*%/);
  });

  it("projette les missions, les dossiers et les membres actifs", async () => {
    signedIn();
    database({
      franchise_operational_missions_v1:{...missions,missions:[{id:requestId,status:"COMPLETED",started_at:null}]},
      franchise_provider_dossiers:[{organizationId:"11111111-1111-4111-8111-111111111111",name:"TEST",companyStatus:"VERIFIED",status:"ACTIVE",createdAt:"2026-11-03T00:00:00Z",teamSize:1,regions:[],qualifications:[{id:"61616161-6161-4616-8616-616161616161",serviceId,serviceCode:"TEST_SERVICE",rowVersion:3,status:"PENDING"}],capacities:[],documents:[]}],
    });
    mocks.from.mockImplementation(()=>chain([{id:currentVersionId,status:"ACTIVE",organization_member_roles:[{role_code:"FRANCHISE_OWNER",revoked_at:null},{role_code:"FRANCHISE_VIEWER",revoked_at:"2026-01-01"}]}]));
    const snapshot = await loadFranchiseOperations({ libraryId, franchiseId, operatorOrganizationId: serviceId });
    expect(snapshot.missions).toEqual([{id:requestId,status:"COMPLETED",startedAt:null}]);
    expect(snapshot.qualifications[0]).toMatchObject({ serviceId, status: "PENDING", rowVersion: 3 });
    expect(snapshot.members).toEqual([{id:currentVersionId,status:"ACTIVE",roles:["FRANCHISE_OWNER"]}]);
    expect(mocks.from.mock.calls.flat().sort()).toEqual(["catalog_service_versions", "organization_memberships"]);
  });
  it("ne transforme pas un incident Auth en succès vide",async()=>{
    mocks.getUser.mockResolvedValue({data:{user:null},error:{status:503}});
    await expect(loadFranchiseOperations({libraryId,franchiseId})).rejects.toThrow("AUTH_UNAVAILABLE");
    expect(mocks.rpc).not.toHaveBeenCalled();expect(mocks.from).not.toHaveBeenCalled();
  });
  it("refuse un contexte de bibliothèque différent dans la projection serveur",async()=>{
    signedIn();
    database({franchise_supervision_metrics:{...metrics,libraryId:serviceId}});
    await expect(loadFranchiseOperations({libraryId,franchiseId})).rejects.toThrow("METRICS_UNAVAILABLE");expect(mocks.from).not.toHaveBeenCalled();
  });
  it.each([
    ["une autre bibliothèque",{...empty,libraryId:serviceId}],
    ["une réponse incomplète",{...empty,complete:false}],
    ["une liste manquante",{...empty,matching:undefined}],
  ])("refuse %s plutôt que d’afficher une liste partielle",async(_label,answer)=>{
    signedIn();database({franchise_operations_snapshot_v1:answer});
    await expect(loadFranchiseOperations({libraryId,franchiseId})).rejects.toThrow("FRANCHISE_OPERATIONS_INVALID_RESPONSE");
  });
  it("signale un refus de la base au lieu d’un espace vide",async()=>{
    signedIn();
    const answer=mocks.rpc.getMockImplementation()!;
    mocks.rpc.mockImplementation(async(name:string,args:unknown)=>name==="franchise_operations_snapshot_v1"?{data:null,error:{code:"42501"}}:answer(name,args));
    await expect(loadFranchiseOperations({libraryId,franchiseId})).rejects.toThrow("FRANCHISE_OPERATIONS_QUERY_FAILED");
  });
});
