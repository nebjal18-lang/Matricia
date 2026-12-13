-- Companion of tests/e2e/franchise-full-cycle.spec.ts (TEST ONLY, rolled back).
-- Native governed commands only: candidature -> review -> organization link ->
-- proposal -> four-eyes approval -> candidate activation (development demo) ->
-- network invitations, for one IT franchise and one STANDARD franchise.
-- Proves the versioned economic terms in exact minor units / basis points, the
-- audit + Event Outbox trail of each governed command, and records the product
-- gaps observed by the E2E as explicit assertions (no simulated link is added).
begin;
set local search_path=public,extensions;
select no_plan();
grant usage on schema extensions to authenticated;

-- Fixtures: identities, operator organizations and memberships only.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('fc000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','fullcycle-admin-a@example.invalid','',now(),'{}','{}',now(),now()),
('fc000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','fullcycle-admin-b@example.invalid','',now(),'{}','{}',now(),now()),
('fc000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','fullcycle-it@example.invalid','',now(),'{}','{}',now(),now()),
('fc000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','fullcycle-std@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code)values('fc000000-0000-4000-8000-000000000001','MATRICIA_ADMIN'),('fc000000-0000-4000-8000-000000000002','MATRICIA_ADMIN');
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('fc100000-0000-4000-8000-000000000003','Full Cycle IT SARL','Full Cycle IT','PENDING','fc000000-0000-4000-8000-000000000003'),
('fc100000-0000-4000-8000-000000000004','Full Cycle Standard SARL','Full Cycle Standard','PENDING','fc000000-0000-4000-8000-000000000004');
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at)values
('fc200000-0000-4000-8000-000000000003','fc100000-0000-4000-8000-000000000003','fc000000-0000-4000-8000-000000000003','ACTIVE',now()),
('fc200000-0000-4000-8000-000000000004','fc100000-0000-4000-8000-000000000004','fc000000-0000-4000-8000-000000000004','ACTIVE',now());
update private.admin_execution_environment_v1 set environment='DEVELOPMENT',configuration_reference='TEST_FULL_CYCLE_ROLLBACK_ONLY',configured_at=clock_timestamp() where singleton;
-- A freshly reset database holds no imported catalogue: provide the IT and BTP libraries
-- the candidatures name, only when they are absent.
insert into public.catalog_libraries(code,slug,steward_organization_id,status,created_by)
select l.code,l.slug,'fc100000-0000-4000-8000-000000000003','PUBLISHED','fc000000-0000-4000-8000-000000000001'
from (values('IT','fullcycle-it'),('BTP','fullcycle-btp'))l(code,slug)
where not exists(select 1 from public.catalog_libraries existing where existing.code=l.code);
-- The local database may hold an earlier ACTIVE demo franchise on these real
-- libraries; this rolled-back test only needs the territories to be free.
create temporary table cycle(k text primary key,v jsonb);
grant select,insert on cycle to authenticated,service_role;
insert into cycle select 'territories',jsonb_build_object(
 'it',(select r from unnest(array['DAKHLA_OUED_ED_DAHAB','LAAYOUNE_SAKIA_EL_HAMRA','GUELMIM_OUED_NOUN','SOUSS_MASSA','DRAA_TAFILALET','MARRAKECH_SAFI','CASABLANCA_SETTAT','BENI_MELLAL_KHENIFRA','RABAT_SALE_KENITRA','FES_MEKNES','ORIENTAL','TANGER_TETOUAN_AL_HOCEIMA'])r
       where not exists(select 1 from public.franchises f join public.catalog_libraries l on l.id=f.library_id where l.code='IT' and f.territory_code=r and f.status='ACTIVE') limit 1),
 'std',(select r from unnest(array['DAKHLA_OUED_ED_DAHAB','LAAYOUNE_SAKIA_EL_HAMRA','GUELMIM_OUED_NOUN','SOUSS_MASSA','DRAA_TAFILALET','MARRAKECH_SAFI','CASABLANCA_SETTAT','BENI_MELLAL_KHENIFRA','RABAT_SALE_KENITRA','FES_MEKNES','ORIENTAL','TANGER_TETOUAN_AL_HOCEIMA'])r
       where not exists(select 1 from public.franchises f join public.catalog_libraries l on l.id=f.library_id where l.code='BTP' and f.territory_code=r and f.status='ACTIVE') limit 1));
select ok((select v->>'it' is not null and v->>'std' is not null from cycle where k='territories'),'a free IT and BTP territory exists for the rolled-back cycle');

-- 1. Public candidature (server action uses the service role).
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
insert into cycle select 'app-it',to_jsonb(public.submit_franchise_application('Candidat IT','fullcycle-it@example.invalid',(select v->>'it' from cycle where k='territories'),'Dirigeant','IT — Informatique','Immédiate','Candidature franchise IT de bout en bout pour le test compagnon des montants.','fr',repeat('a',64)));
insert into cycle select 'app-std',to_jsonb(public.submit_franchise_application('Candidat Standard','fullcycle-std@example.invalid',(select v->>'std' from cycle where k='territories'),'Dirigeant','BTP — Bâtiment','Immédiate','Candidature franchise standard de bout en bout pour le test compagnon.','fr',repeat('b',64)));
reset role;
select is((select status from public.franchise_applications where id=(select(v#>>'{}')::uuid from cycle where k='app-it')),'REGISTERED','IT candidature is registered');
select is((select count(*)::integer from public.franchise_application_events where application_id in((select(v#>>'{}')::uuid from cycle where k='app-it'),(select(v#>>'{}')::uuid from cycle where k='app-std'))),2,'each submission writes one immutable application event');

-- 2. Admin A instruction: company review, documents, organization link, proposal.
create function pg_temp.act(p uuid,a text default 'aal2')returns void language sql as $$select set_config('request.jwt.claims',jsonb_build_object('sub',p,'role','authenticated','aal',a)::text,true)$$;
create function pg_temp.row_version(p_key text)returns integer language sql as $$select row_version from public.franchise_applications where id=(select(v#>>'{}')::uuid from cycle where k=p_key)$$;
grant execute on function pg_temp.row_version(text) to authenticated;
set local role authenticated;
select pg_temp.act('fc000000-0000-4000-8000-000000000001');
do $$declare kind text;org uuid;begin
 foreach kind in array array['it','std'] loop
  org:=case kind when 'it' then 'fc100000-0000-4000-8000-000000000003'::uuid else 'fc100000-0000-4000-8000-000000000004'::uuid end;
  perform public.review_franchise_application((select(v#>>'{}')::uuid from cycle where cycle.k='app-'||kind),'COMPANY_REVIEW','Revue société complète du candidat',pg_temp.row_version('app-'||kind),'fullcycle-company-'||kind);
  perform public.review_franchise_application((select(v#>>'{}')::uuid from cycle where cycle.k='app-'||kind),'DOCUMENT_REVIEW','Pièces justificatives vérifiées',pg_temp.row_version('app-'||kind),'fullcycle-documents-'||kind);
  perform public.link_franchise_application_organization((select(v#>>'{}')::uuid from cycle where cycle.k='app-'||kind),org,'Organisation opératrice du candidat',pg_temp.row_version('app-'||kind),'fullcycle-link-'||kind);
 end loop;end$$;
-- The IT proposal asks for a fee: the command must force the Gold Master exemption.
insert into cycle select 'prop-it',public.propose_franchise_from_application((select(v#>>'{}')::uuid from cycle where k='app-it'),250000,'UPFRONT',0,24,'Territoire IT','نطاق المعلوميات','Aucune condition particulière',encode(extensions.digest('fullcycle-it-code','sha256'),'hex'),'Proposition de mandat IT',pg_temp.row_version('app-it'),'fullcycle-propose-it');
insert into cycle select 'prop-std',public.propose_franchise_from_application((select(v#>>'{}')::uuid from cycle where k='app-std'),1500000,'UPFRONT',0,36,'Territoire BTP','نطاق البناء','Aucune condition particulière',encode(extensions.digest('fullcycle-std-code','sha256'),'hex'),'Proposition de mandat standard',pg_temp.row_version('app-std'),'fullcycle-propose-std');
reset role;
select is((select operator_code from public.franchises where id=(select(v->>'franchise_id')::uuid from cycle where k='prop-it')),'HATIM_AHMITECH','IT franchise operator is Hatim Ahmitech');
select is((select franchise_type from public.franchises where id=(select(v->>'franchise_id')::uuid from cycle where k='prop-it')),'IT','IT library yields an IT franchise');
select is((select franchise_type from public.franchises where id=(select(v->>'franchise_id')::uuid from cycle where k='prop-std')),'STANDARD','non-IT library yields a STANDARD franchise');
select is((select row(entry_fee_minor,entry_fee_mode,franchisee_share_bps,neoxa_share_bps,matricia_share_bps)::text from public.franchise_mandate_versions where id=(select(v->>'mandate_version_id')::uuid from cycle where k='prop-it')),'(0,EXEMPT,5000,5000,0)','IT mandate: entry fee 0 minor exempt, 50 % Hatim / 50 % Jalil-NEOXA / 0 % Asma-Matricia');
select is((select row(entry_fee_minor,entry_fee_mode,franchisee_share_bps,neoxa_share_bps,matricia_share_bps)::text from public.franchise_mandate_versions where id=(select(v->>'mandate_version_id')::uuid from cycle where k='prop-std')),'(1500000,UPFRONT,5000,2500,2500)','standard mandate: 15 000,00 MAD entry fee in minor units, 50 % franchisee / 25 % Jalil-NEOXA / 25 % Asma-Matricia');
select is((select economic_rule_version_id from public.franchise_mandate_versions where id=(select(v->>'mandate_version_id')::uuid from cycle where k='prop-it')),(select id from public.franchise_economic_rule_versions where franchise_type='IT' and status='ACTIVE' order by version desc limit 1),'IT mandate is bound to the active versioned IT economic rule');
select is((select economic_rule_version_id from public.franchise_mandate_versions where id=(select(v->>'mandate_version_id')::uuid from cycle where k='prop-std')),(select id from public.franchise_economic_rule_versions where franchise_type='STANDARD' and status='ACTIVE' order by version desc limit 1),'standard mandate is bound to the active versioned STANDARD economic rule');
select ok((select count(*)>=2 from public.audit_events where resource_id in((select v->>'franchise_id' from cycle where k='prop-it'),(select v->>'franchise_id' from cycle where k='prop-std'),(select v->>'approval_request_id' from cycle where k='prop-it'),(select v->>'approval_request_id' from cycle where k='prop-std'),(select v->>'mandate_version_id' from cycle where k='prop-it'),(select v->>'mandate_version_id' from cycle where k='prop-std'))),'each governed proposal is audited');
select ok((select count(*)>=2 from public.event_outbox where organization_id in('fc100000-0000-4000-8000-000000000003','fc100000-0000-4000-8000-000000000004')),'each governed proposal emits an Outbox event');

-- 3. Four-eyes: the proposer cannot approve; Admin B approves.
set local role authenticated;
select throws_ok($$select public.decide_franchise_governance((select(v->>'approval_request_id')::uuid from cycle where k='prop-it'),'APPROVE','Auto-approbation interdite',1,'fullcycle-self-approve')$$,'42501',null,'the proposer cannot approve their own franchise mandate');
select pg_temp.act('fc000000-0000-4000-8000-000000000002');
select public.decide_franchise_governance((select(v->>'approval_request_id')::uuid from cycle where k='prop-'||t),'APPROVE','Approbation indépendante du mandat',(select row_version from public.franchise_approval_requests where id=(select(v->>'approval_request_id')::uuid from cycle where k='prop-'||t)),'fullcycle-approve-'||t) from unnest(array['it','std'])t;

-- 4. Candidate activation (development, explicitly non contractual) with the private code.
select pg_temp.act('fc000000-0000-4000-8000-000000000003');
insert into cycle select 'preview-it',public.franchise_invitation_activation_preview((select(v->>'invitation_id')::uuid from cycle where k='prop-it'));
insert into cycle select 'act-it',public.simulate_franchise_invitation_acceptance((select(v->>'invitation_id')::uuid from cycle where k='prop-it'),encode(extensions.digest('fullcycle-it-code','sha256'),'hex'),(select(v->>'rowVersion')::integer from cycle where k='preview-it'),(select(v->>'mandate_version_id')::uuid from cycle where k='prop-it'),(select v->>'mandateHash' from cycle where k='preview-it'),true,'fullcycle-activate-it');
select pg_temp.act('fc000000-0000-4000-8000-000000000004');
insert into cycle select 'preview-std',public.franchise_invitation_activation_preview((select(v->>'invitation_id')::uuid from cycle where k='prop-std'));
insert into cycle select 'act-std',public.simulate_franchise_invitation_acceptance((select(v->>'invitation_id')::uuid from cycle where k='prop-std'),encode(extensions.digest('fullcycle-std-code','sha256'),'hex'),(select(v->>'rowVersion')::integer from cycle where k='preview-std'),(select(v->>'mandate_version_id')::uuid from cycle where k='prop-std'),(select v->>'mandateHash' from cycle where k='preview-std'),true,'fullcycle-activate-std');
reset role;
select is((select string_agg(status||'/'||activation_mode,',' order by franchise_type) from public.franchises where id in((select(v->>'franchise_id')::uuid from cycle where k='prop-it'),(select(v->>'franchise_id')::uuid from cycle where k='prop-std'))),'ACTIVE/NON_CONTRACTUAL_DEMO,ACTIVE/NON_CONTRACTUAL_DEMO','both franchises are active in explicit non-contractual demo mode');
select is((select count(*)::integer from public.organizations where id in('fc100000-0000-4000-8000-000000000003','fc100000-0000-4000-8000-000000000004') and status='ACTIVE'),2,'activation activates the pending operator organizations');
select is((select count(*)::integer from public.franchise_activation_evidence where franchise_id in((select(v->>'franchise_id')::uuid from cycle where k='prop-it'),(select(v->>'franchise_id')::uuid from cycle where k='prop-std')) and activation_mode='NON_CONTRACTUAL_DEMO'),2,'each activation keeps hashed non-contractual evidence');
select is((select entry_fee_minor from public.franchise_mandate_versions where id=(select current_mandate_version_id from public.franchises where id=(select(v->>'franchise_id')::uuid from cycle where k='prop-it'))),0::bigint,'the active IT mandate still carries a zero entry fee');

-- 5. Network invitations by the active IT franchisee (two providers, two clients).
-- The mandate takes effect at activation time; invitations are a later request.
-- matricia:test-request-boundary
set local role authenticated;
select pg_temp.act('fc000000-0000-4000-8000-000000000003');
insert into cycle select 'inv-'||t,public.queue_franchise_network_invitations_v1(
 (select(v->>'franchise_id')::uuid from cycle where k='prop-it'),
 (select m.territory_version_id from public.franchises f join public.franchise_mandate_versions m on m.id=f.current_mandate_version_id where f.id=(select(v->>'franchise_id')::uuid from cycle where k='prop-it')),
 t,'fc000000-0000-4000-8000-000000000003',
 (select jsonb_agg(jsonb_build_object('invitation_id',extensions.gen_random_uuid(),'token_hash',encode(extensions.digest('fullcycle-'||t||n,'sha256'),'hex'),'display_name','Invité '||t||' '||n,'contact_email','fullcycle-'||lower(t)||n||'@example.invalid','organization_name','Organisation '||t||' '||n,'source_code','INVITE','next_followup_at',(now()+interval '7 days')::text,'phone','','locale','fr'))from generate_series(1,2)n),
 true,'fullcycle-network-'||t) from unnest(array['PROVIDER','CLIENT'])t;
reset role;
select is((select string_agg(v->>'created',',' order by k) from cycle where k like 'inv-%'),'2,2','two provider and two client invitations are queued');
select is((select count(*)::integer from public.event_outbox where event_type='FranchiseNetworkInvitationRequestedV1' and organization_id='fc100000-0000-4000-8000-000000000003'),4,'every invitation is delivered through the Event Outbox');

-- 6. Product gaps observed end to end (assertions document the current boundary).
select ok(not exists(select 1 from pg_proc where proname in('submit_franchise_application','review_franchise_application','link_franchise_application_organization') and prosrc ~ 'event_outbox'),'GAP: candidature submission/review/link emit no Outbox event (only franchise_application_events)');
select ok((select position('<>''service_role''' in prosrc)>0 and position('PROVIDER_COMMISSION_RECEIPT_DENIED' in prosrc)>0 from pg_proc where proname='record_provider_commission_receipt'),'GAP: the commission receipt (MISSION_RECEIPT) is a service-role-only command without a user-facing path');
select ok(not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname ~ '(provider_invoice|provider_commission).*(payment_intent|checkout)'),'GAP: no DEMO/sandbox payment intent exists for a provider commission invoice');
select ok((select prosrc ~ 'FRANCHISE_NATIVE_REVENUE_RECONCILIATION_REQUIRED' from pg_proc where proname='post_franchise_pnl_entry'),'GAP: a mission commission cannot become franchise P&L revenue; only credit consumption allocations can');
select * from finish();
rollback;
