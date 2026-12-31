import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it } from "vitest";
import { CreationPreparation,DocumentSharePreparation } from "./creation-preparation";
import type { SpaceSnapshot } from "@/modules/admin/data/spaces/space-data";
import type { AdminSpaceId } from "@/modules/admin/data/spaces/admin-nav";
const snapshot: SpaceSnapshot = {reason:null,rows:[],treat:[],supervision:null,providers:null,governance:null};
describe("Governed creation entrypoints",()=>{
 it.each(["devis","contrats","missions","jalons","territoires","franchises","gouvernance","avenants","diagnostics","demandes","matching","litiges","messagerie"] as AdminSpaceId[])("does not accept a generic free-text command for %s",space=>{for(const locale of ["fr","ar"] as const){const html=renderToStaticMarkup(<CreationPreparation locale={locale} query="?organizationId=org" space={space} snapshot={snapshot}/>);expect(html).not.toContain("<form");expect(html).not.toContain('name="resourceId"');expect(html).toContain(locale==="ar"?"من يتصرف":"Qui agit");expect(html).toContain("ws-empty");expect(html).not.toContain(`href="/${locale}/client/`);expect(html).toContain(`/${locale}/administration/${space}?organizationId=org`);}});
 it("routes franchise creation to the public deposit, admin review queue and gouvernance",()=>{const html=renderToStaticMarkup(<CreationPreparation locale="fr" query="?organizationId=org" space="franchises" snapshot={snapshot}/>);expect(html).toContain("/franchise/candidature");expect(html).toContain("/administration/candidatures-franchise?organizationId=org");expect(html).toContain("/administration/gouvernance?organizationId=org");expect(html).toContain("formulaire de dépôt");expect(html).not.toContain("<form");});
 it("routes gouvernance creation to candidatures and territoires instead of a free form",()=>{const html=renderToStaticMarkup(<CreationPreparation locale="fr" query="?organizationId=org" space="gouvernance" snapshot={snapshot}/>);expect(html).toContain("/administration/candidatures-franchise?organizationId=org");expect(html).toContain("/administration/territoires?organizationId=org");expect(html).toContain("/administration/franchises?organizationId=org");expect(html).not.toContain("<form");});
 it("lists active clients that have no diagnostic yet, without raw UUIDs or other companies",()=>{
  const client={member_count:1,open_requests:0,open_disputes:0,created_at:"2026-09-01T00:00:00Z",role_codes:["CLIENT"],status:"ACTIVE"};
  const supervision={organizations:[
    {...client,id:"11111111-1111-4111-8111-111111111111",display_name:"Atlas Client Services",legal_name:"Atlas"},
    {...client,id:"22222222-2222-4222-8222-222222222222",display_name:"Client archivé",legal_name:"Archivé",status:"ARCHIVED"},
    {...client,id:"33333333-3333-4333-8333-333333333333",display_name:"Conseil Anfa",legal_name:"Conseil Anfa SARL",role_codes:["PROVIDER"]},
    {...client,id:"44444444-4444-4444-8444-444444444444",display_name:"Déjà diagnostiqué",legal_name:"Déjà"},
  ],diagnostics:[{id:"d1",organization_id:"44444444-4444-4444-8444-444444444444"}]} as NonNullable<SpaceSnapshot["supervision"]>;
  const html=renderToStaticMarkup(<CreationPreparation locale="fr" query="" space="diagnostics" snapshot={{...snapshot,supervision}}/>);
  expect(html).toContain("client-space-table");
  expect(html).toContain("/administration/entreprises/11111111-1111-4111-8111-111111111111");
  expect(html).not.toContain("Client archivé");
  expect(html).not.toContain("Conseil Anfa");
  expect(html).not.toContain("Déjà diagnostiqué");
  expect(html).not.toMatch(/>11111111/);
 });
 it("follows consultations without an answer and requests without a search",()=>{
  const request={organization_id:"o",organization_name:"Client A",status:"OPEN",created_at:"2026-12-01T00:00:00Z",title_fr:"Site vitrine"};
  const supervision={requests:[{...request,id:"waiting",matching_runs:1,rfq_count:2,quote_count:0},{...request,id:"answered",matching_runs:1,rfq_count:1,quote_count:1},{...request,id:"idle",matching_runs:0,rfq_count:0,quote_count:0}]} as NonNullable<SpaceSnapshot["supervision"]>;
  const quotes=renderToStaticMarkup(<CreationPreparation locale="fr" query="" space="devis" snapshot={{...snapshot,supervision}}/>);
  expect(quotes).toContain("/administration/demandes/waiting");
  expect(quotes).toContain("2 consultations envoyées, aucune réponse");
  expect(quotes).not.toContain("/demandes/answered");
  expect(quotes).not.toContain("/demandes/idle");
  const matching=renderToStaticMarkup(<CreationPreparation locale="fr" query="" space="matching" snapshot={{...snapshot,supervision}}/>);
  expect(matching).toContain("/administration/demandes/idle");
  expect(matching).not.toContain("/demandes/waiting");
 });
 it("selects only retained quotes as authoritative contract sources",()=>{const supervision={quotes:[{id:"retained",status:"SELECTED",client_name:"Client A",provider_name:"Provider A"},{id:"unselected",status:"SUBMITTED",client_name:"Client B",provider_name:"Provider B"}],contracts:[]} as unknown as NonNullable<SpaceSnapshot["supervision"]>;const html=renderToStaticMarkup(<CreationPreparation locale="fr" query="?organizationId=org" space="contrats" snapshot={{...snapshot,supervision}}/>);expect(html).toContain("/administration/devis/retained?organizationId=org");expect(html).not.toContain("unselected");});
 it("requires an active contract without an existing mission",()=>{const supervision={contracts:[{id:"ready",status:"ACTIVE",mission_id:null,client_name:"Client",provider_name:"Provider",client_organization_id:"client-org"},{id:"draft",status:"DRAFT",mission_id:null},{id:"already-created",status:"ACTIVE",mission_id:"mission"}]} as NonNullable<SpaceSnapshot["supervision"]>;const html=renderToStaticMarkup(<CreationPreparation locale="fr" query="" space="missions" snapshot={{...snapshot,supervision}}/>);expect(html).toContain("/administration/contrats/ready");expect(html).not.toContain("/client/");expect(html).not.toContain("/contrats/draft");expect(html).not.toContain("already-created");});
 it.each(["fr","ar"] as const)("names document sharing truthfully in %s and links an exact existing version",locale=>{const rows=[{id:"doc-1",href:"",title:"Legal document",status:"VERIFIED",tone:"mint" as const,cells:[],organizationId:"org"}];const html=renderToStaticMarkup(<DocumentSharePreparation locale={locale} query="?organizationId=org" snapshot={{...snapshot,rows}}/>);expect(html).toContain(`/${locale}/administration/documents/doc-1/reutilisation?organizationId=org`);expect(html).toContain(locale==="ar"?"لا يُستورد أي ملف":"Aucun fichier n’est importé");expect(html).not.toContain('type="file"');});
 it("announces the real missing document precondition",()=>{const html=renderToStaticMarkup(<DocumentSharePreparation locale="fr" query="" snapshot={snapshot}/>);expect(html).toContain("coffre de son propriétaire");expect(html).not.toContain("<form");});
});
