begin;
set local search_path=public,private,extensions;
select plan(18);

-- La file de répartition propose toujours la franchise IT pour une mission IT, seule franchise que la base accepte.
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select ('fc470000-0000-4000-8000-'||lpad(p,12,'0'))::uuid $$;
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
values(pg_temp.id('1'),'00000000-0000-0000-0000-000000000000','authenticated','authenticated','itsug-470@example.invalid','',now(),'{}','{}',now(),now(),'','','','');
insert into public.platform_user_roles(user_id,role_code) values(pg_temp.id('1'),'FINANCE_MANAGER');
insert into public.organizations(id,legal_name,display_name,status,created_by)
 select pg_temp.id(c),'IT470 '||c,'IT470 '||c,'ACTIVE',pg_temp.id('1') from unnest(array['c1','c2','b1','b2','b3','f1','f2']) c;

set local session_replication_role=replica;
insert into public.catalog_libraries(id,code,slug,steward_organization_id,created_by) values
 (pg_temp.id('a1'),'IT','it-470',pg_temp.id('f1'),pg_temp.id('1')),
 (pg_temp.id('a2'),'MC470','mc470',pg_temp.id('f2'),pg_temp.id('1'))
on conflict do nothing;
insert into public.franchises(id,library_id,operator_organization_id,franchise_type,operator_code,territory_code,status,created_by)
 select pg_temp.id('f001'),l.id,pg_temp.id('f1'),'IT','HATIM_AHMITECH','MC470_IT','ACTIVE',pg_temp.id('1') from public.catalog_libraries l where l.code='IT';
insert into public.franchises(id,library_id,operator_organization_id,franchise_type,operator_code,territory_code,status,created_by) values
 (pg_temp.id('f002'),pg_temp.id('a2'),pg_temp.id('f2'),'STANDARD','FRANCHISEE','MC470_STD','ACTIVE',pg_temp.id('1'));
-- b1 : amené par personne ; b2 : amené par l'autre franchisé ; b3 : amené par la franchise IT.
insert into public.franchise_network_referrals(invitation_id,source_franchise_id,prospect_id,target_organization_id,prospect_type,accepted_by) values
 (pg_temp.id('e1'),pg_temp.id('f002'),pg_temp.id('e2'),pg_temp.id('b2'),'PROVIDER',pg_temp.id('1')),
 (pg_temp.id('e3'),pg_temp.id('f001'),pg_temp.id('e4'),pg_temp.id('b3'),'PROVIDER',pg_temp.id('1'));

-- c2 : client invité par le sous-traitant b1.
insert into public.provider_client_referrals(invitation_id,provider_organization_id,client_organization_id,accepted_by)
 values(pg_temp.id('e5'),pg_temp.id('b1'),pg_temp.id('c2'),pg_temp.id('1'));

-- Missions 1 à 3 : IT avec b1, b2, b3. Missions 4 et 5 : hors IT avec b1, b2. Missions 6 et 7 : IT, client c2, avec b1 puis b2.
create temporary table chain(n integer primary key,library text,provider text,client text not null) on commit drop;
insert into chain values(1,'IT','b1','c1'),(2,'IT','b2','c1'),(3,'IT','b3','c1'),(4,'MC470','b1','c1'),(5,'MC470','b2','c1'),(6,'IT','b1','c2'),(7,'IT','b2','c2');
insert into public.service_requests(id,client_organization_id,library_id,service_id,created_by)
 select pg_temp.id('5'||n),pg_temp.id(client),l.id,pg_temp.id('6'||n),pg_temp.id('1') from chain join public.catalog_libraries l on l.code=chain.library;
insert into public.rfqs(id,request_id,request_version_id,matching_run_id,deadline,invited_count,opened_by)
 select pg_temp.id('7'||n),pg_temp.id('5'||n),pg_temp.id('8'||n),pg_temp.id('9'||n),now()+interval '1 day',1,pg_temp.id('1') from chain;
insert into public.quotes(id,rfq_id,rfq_provider_id,provider_organization_id,created_by)
 select pg_temp.id('10'||n),pg_temp.id('7'||n),pg_temp.id('11'||n),pg_temp.id(provider),pg_temp.id('1') from chain;
insert into public.quote_versions(id,quote_id,rfq_id,provider_organization_id,version_number,lifecycle_status,submitted_at,change_reason,currency,solution_fr,deliverables,warranty_fr,correction_terms_fr,proposed_start_date,duration_days,valid_until,subtotal_minor,tax_minor,total_minor,recurring_subtotal_minor,calculation_basis,content_hash,created_by)
 select pg_temp.id('12'||n),pg_temp.id('10'||n),pg_temp.id('7'||n),pg_temp.id(provider),1,'SUBMITTED',now(),'Version de test','MAD','Solution de test proposée','["Livrable"]'::jsonb,'Garantie de test','Corrections de test',current_date,10,now()+interval '30 days',1000000,200000,1200000,0,'{}',repeat('a',64),pg_temp.id('1') from chain;
insert into public.quote_items(quote_version_id,line_number,item_kind,label_fr,quantity,unit_code,unit_price_minor,subtotal_minor,tax_rule_version_id,tax_rate_basis_points,tax_minor,total_minor)
 select pg_temp.id('12'||n),1,'ONE_TIME','Forfait de test',1,'FORFAIT',1000000,1000000,pg_temp.id('77'),2000,200000,1200000 from chain;
insert into public.contract_versions(id,contract_id,version,selected_quote_version_id,request_snapshot,quote_snapshot,clauses,price_minor,currency,commission_rule_snapshot,content_hash,change_reason,created_by)
 select pg_temp.id('13'||n),pg_temp.id('14'||n),1,pg_temp.id('12'||n),'{}','{}','{}',1200000,'MAD','{}',repeat('b',64),'Version de test',pg_temp.id('1') from chain;
insert into public.missions(id,contract_id,contract_version_id,client_organization_id,provider_organization_id,status,created_by)
 select pg_temp.id('15'||n),pg_temp.id('14'||n),pg_temp.id('13'||n),pg_temp.id(client),pg_temp.id(provider),'COMPLETED',pg_temp.id('1') from chain;
insert into public.direct_client_provider_payments(id,client_organization_id,provider_organization_id,mission_id,contract_version_id,contractual_amount_minor,declared_paid_minor,currency,paid_at,payment_method,provider_reference,confirmation_status,correlation_id,recorded_by)
 select pg_temp.id('16'||n),pg_temp.id(client),pg_temp.id(provider),pg_temp.id('15'||n),pg_temp.id('13'||n),1200000,1200000,'MAD',clock_timestamp(),'BANK_TRANSFER','IT470-PAY-'||n,'CONFIRMED',extensions.gen_random_uuid(),pg_temp.id('1') from chain;
set local session_replication_role=origin;

create function pg_temp.act_as(p_aal text) returns void language sql as $$
 select set_config('request.jwt.claim.sub',pg_temp.id('1')::text,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.id('1'),'role','authenticated','aal',p_aal)::text,true);
$$;
create function pg_temp.candidate(n integer) returns jsonb language sql stable as $$
 select e from jsonb_array_elements(public.list_commission_allocation_candidates_v1(200)) e where e->>'payment_id'=pg_temp.id('16'||n)::text
$$;
create function pg_temp.suggested(n integer) returns uuid language sql stable as $$ select (pg_temp.candidate(n)->>'suggested_franchise_id')::uuid $$;
create function pg_temp.allocate(n integer,f uuid) returns jsonb language sql as $$
 select public.allocate_mission_commission_v2(pg_temp.id('16'||n),f,1000000,'[]'::jsonb,'it470-allocate-'||n)
$$;
create function pg_temp.shares(n integer) returns text language sql stable as $$
 select string_agg(e.beneficiary_code||':'||e.amount_minor,',' order by e.beneficiary_code)
 from public.mission_commission_ledger_entries e join public.mission_commission_allocations a on a.id=e.allocation_id where a.payment_evidence_id=pg_temp.id('16'||n)
$$;
select pg_temp.act_as('aal2');

-- 1. Franchise proposée.
select is((select f.franchise_type||'/'||f.status from public.franchises f where f.id=pg_temp.suggested(1)),'IT/ACTIVE','mission IT sans invitation : la franchise IT est proposée');
select is((select f.franchise_type||'/'||f.status from public.franchises f where f.id=pg_temp.suggested(2)),'IT/ACTIVE','mission IT, sous-traitant amené par un autre franchisé : la franchise IT est proposée');
select is(pg_temp.suggested(3),pg_temp.id('f001'),'mission IT, sous-traitant amené par la franchise IT : cette franchise est proposée');
select is(pg_temp.suggested(4),null,'mission hors IT sans invitation : aucune franchise');
select is(pg_temp.suggested(5),pg_temp.id('f002'),'mission hors IT : le franchisé qui a amené le sous-traitant reste proposé');
select is(pg_temp.candidate(1)->>'mission_library_code','IT','la file indique une mission IT');
select is(pg_temp.candidate(4)->>'mission_library_code','MC470','la file indique une mission hors IT');

-- 2. Répartition avec la franchise proposée : moitié Hatim, moitié Jalil-NEOXA, rien pour Mme Asma ni un autre franchisé.
select throws_ok($$select pg_temp.allocate(2,pg_temp.id('f002'))$$,'22023','INVALID_MISSION_COMMISSION_FRANCHISE','un autre franchisé ne peut pas recevoir une commission IT');
select lives_ok($$select pg_temp.allocate(1,pg_temp.suggested(1))$$,'mission IT sans invitation : la répartition passe');
select is(pg_temp.shares(1),'ASMA_MATRICIA:0,FRANCHISEE:100000,INVITING_PROVIDER:0,NEOXA_JALIL:100000','mission IT sans invitation : 50/50 et 0 pour Mme Asma');
select lives_ok($$select pg_temp.allocate(2,pg_temp.suggested(2))$$,'mission IT, autre franchisé : la répartition passe');
select is(pg_temp.shares(2),'ASMA_MATRICIA:0,FRANCHISEE:100000,INVITING_PROVIDER:0,NEOXA_JALIL:100000','mission IT, autre franchisé : 50/50 et 0 pour Mme Asma');
select is((select f.franchise_type from public.mission_commission_allocations a join public.franchises f on f.id=a.franchise_id where a.payment_evidence_id=pg_temp.id('162')),'IT','la part du franchisé va à la franchise IT');

select lives_ok($$select pg_temp.allocate(6,pg_temp.suggested(6))$$,'mission IT, client invité par le sous-traitant qui réalise : la répartition passe');
select is(pg_temp.shares(6),'ASMA_MATRICIA:0,FRANCHISEE:50000,INVITING_PROVIDER:0,NEOXA_JALIL:50000','commission à 10 %, 50/50 et 0 pour Mme Asma');
select lives_ok($$select pg_temp.allocate(7,pg_temp.suggested(7))$$,'mission IT, client invité par un autre sous-traitant : la répartition passe');
select is(pg_temp.shares(7),'ASMA_MATRICIA:0,FRANCHISEE:83334,INVITING_PROVIDER:33333,NEOXA_JALIL:83333','prime d’apport gardée, le reste 50/50, 0 pour Mme Asma ni pour le franchisé qui a amené le réalisateur');

-- 3. Sans franchise IT en activité, rien n'est proposé : la répartition reste refusée, jamais détournée.
set local session_replication_role=replica;
update public.franchises set status='TERMINATED' where franchise_type='IT';
set local session_replication_role=origin;
select is(pg_temp.suggested(3),null,'aucune franchise IT en activité : aucune proposition');

select * from finish();
rollback;
