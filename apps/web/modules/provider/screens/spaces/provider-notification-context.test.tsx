import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks=vi.hoisted(()=>({space:vi.fn(),dashboard:vi.fn(),notifications:vi.fn(),inbox:vi.fn(),board:vi.fn()}));
vi.mock("next/navigation",async original=>({...await original<typeof import("next/navigation")>(),useRouter:()=>({refresh:vi.fn()})}));
vi.mock("@/app/[locale]/securite/compte/actions",()=>({getAccountSecurity:vi.fn()}));
vi.mock("@/app/[locale]/securite/sessions/actions",()=>({listMySessions:vi.fn()}));
vi.mock("@/modules/provider/data/spaces/context",()=>({resolveProviderSpace:mocks.space}));
vi.mock("@/modules/provider/data/qualification/repository",()=>({loadProviderDashboard:mocks.dashboard}));
vi.mock("@/modules/shared/lib/notifications/repository",()=>({loadNotificationCenter:mocks.notifications}));
vi.mock("@/modules/provider/data/messages/inbox",()=>({loadProviderInbox:mocks.inbox}));
vi.mock("@/modules/shared/lib/internal-messaging/server-repository",()=>({createInternalMessagingRepository:async()=>({})}));
vi.mock("@/modules/provider/ui/provider-app-shell",()=>({ProviderAppShell:({children}:{children:ReactNode})=><div>{children}</div>}));
vi.mock("@/app/[locale]/notifications/actions",()=>({saveNotificationPreference:vi.fn(),markNotificationRead:vi.fn()}));
vi.mock("@/modules/provider/screens/messages/inbox-board",()=>({ProviderInboxBoard:(props:{notificationsUnavailable:boolean;notifications:Array<{subject:string}>})=>{mocks.board(props);return <main>{props.notificationsUnavailable?<p role="alert">NOTIFICATIONS_UNAVAILABLE</p>:props.notifications.map((item,index)=><p key={index}>{item.subject}</p>)}</main>}}));
import SettingsPage from "@/app/[locale]/sous-traitant/parametres/page";
const selected="ab970000-0000-4000-8000-000000000001",other="ab970000-0000-4000-8000-000000000002";
const space={status:"success",readError:null,selectedOrganizationId:selected,selectedQuery:`?organizationId=${selected}`,userEmail:null,organizationName:"Selected test Provider",organizations:[{id:other,name:"Other test Provider"},{id:selected,name:"Selected test Provider"}]};
beforeEach(()=>{
  vi.clearAllMocks();mocks.space.mockResolvedValue(space);
  mocks.dashboard.mockResolvedValue({status:"success",dashboard:{organizationId:selected,services:[],regionCodes:[]}});
  mocks.notifications.mockImplementation(async(locale:string,organizationId:string)=>organizationId===selected?{status:"success",dashboard:{organizationId:selected,organizationName:"Selected test Provider",canViewDeliveryOperations:false,categories:[{code:"MISSION_ALERT",label:locale==="ar"?"تنبيهات المهمة":"Alertes de mission",mandatory:false}],preferences:[],notifications:[{id:selected,subject:locale==="ar"?"تنبيه مرخص للمؤسسة المحددة":"Alerte autorisée de l’organisation sélectionnée",created_at:"2026-11-02T12:00:00Z",cta_path:null,read_at:null}],templates:[]}}:{status:"error",reason:"NO_ORGANIZATION"});
  mocks.inbox.mockResolvedValue({inbox:{status:"success",value:{inbox:[],total:0,pageSize:25}},options:{status:"success",value:{options:[]}},history:null});
});
describe("Provider notification callers retain authorized organization context",()=>{
  it.each(["fr","ar"])("SSR renders one real preference form for the selected shell organization in %s",async locale=>{
    const html=renderToStaticMarkup(await SettingsPage({params:Promise.resolve({locale}),searchParams:Promise.resolve({})}));
    expect(mocks.notifications).toHaveBeenCalledExactlyOnceWith(locale,selected);
    expect(html).toContain(`data-organization-id="${selected}"`);expect(html).toContain("MISSION_ALERT:EMAIL");expect(html.match(/type="submit"/gu)).toHaveLength(1);
    expect(html).toContain(locale==="ar"?"تنبيهات المهمة":"Alertes de mission");
    expect(html).not.toContain(`data-organization-id="${other}"`);expect(html).not.toContain('data-workspace-failure=');
  });
  it.each(["fr","ar"])("keeps an explicit notification refusal precise and does not render editable preferences in %s",async locale=>{
    mocks.notifications.mockResolvedValue({status:"error",reason:"FORBIDDEN"});
    const html=renderToStaticMarkup(await SettingsPage({params:Promise.resolve({locale}),searchParams:Promise.resolve({organizationId:selected})}));
    expect(mocks.notifications).toHaveBeenCalledExactlyOnceWith(locale,selected);expect(html).toContain('data-error-reason="FORBIDDEN"');
    expect(html).toContain(locale==="ar"?"الوصول غير مسموح":"Accès non autorisé");expect(html).not.toContain("provider-preferences");
  });
  it.each(["fr","ar"])("does not fall back to the first employer when notification context is absent in %s",async locale=>{
    mocks.space.mockResolvedValue({...space,selectedOrganizationId:null,selectedQuery:""});
    const html=renderToStaticMarkup(await SettingsPage({params:Promise.resolve({locale}),searchParams:Promise.resolve({})}));
    expect(mocks.notifications).not.toHaveBeenCalled();
    expect(html).toContain(locale==="ar"?"اختاروا مؤسسة":"Choisissez une organisation");
    expect(html).not.toContain("provider-preferences");
  });
});
