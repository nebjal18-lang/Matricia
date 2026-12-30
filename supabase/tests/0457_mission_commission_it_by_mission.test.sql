begin;
set local search_path=public,private,extensions;
select plan(16);

-- La répartition IT (Mme Asma à 0 %) suit la bibliothèque de la mission, pas le type de franchise.
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select ('fc457000-0000-4000-8000-'||lpad(p,12,'0'))::uuid $$;
set local session_replication_role=replica;
insert into public.catalog_libraries(id,code,slug,steward_organization_id,created_by) values
 (pg_temp.id('a1'),'IT','it-457',pg_temp.id('f1'),pg_temp.id('1')),
 (pg_temp.id('a2'),'MC457','mc457',pg_temp.id('f1'),pg_temp.id('1'))
on conflict do nothing;
insert into public.franchises(id,library_id,operator_organization_id,franchise_type,operator_code,territory_code,status,created_by) values
 (pg_temp.id('f001'),pg_temp.id('a1'),pg_temp.id('f1'),'IT','HATIM_AHMITECH','MC457_IT','ACTIVE',pg_temp.id('1')),
 (pg_temp.id('f002'),pg_temp.id('a2'),pg_temp.id('f2'),'STANDARD','FRANCHISEE','MC457_STD','ACTIVE',pg_temp.id('1'));
insert into public.franchise_network_referrals(invitation_id,source_franchise_id,prospect_id,target_organization_id,prospect_type,accepted_by) values
 (pg_temp.id('e1'),pg_temp.id('f001'),pg_temp.id('e2'),pg_temp.id('c1'),'CLIENT',pg_temp.id('1')),
 (pg_temp.id('e3'),pg_temp.id('f001'),pg_temp.id('e4'),pg_temp.id('b1'),'PROVIDER',pg_temp.id('1'));

-- Une chaîne mission -> contrat -> devis -> consultation -> demande par bibliothèque : 1 = IT, 2 = hors IT.
insert into public.service_requests(id,client_organization_id,library_id,service_id,created_by)
 select pg_temp.id('5'||n),pg_temp.id('c1'),(select id from public.catalog_libraries where code=case n when 1 then 'IT' else 'MC457' end),pg_temp.id('6'||n),pg_temp.id('1') from generate_series(1,2) n;
insert into public.rfqs(id,request_id,request_version_id,matching_run_id,deadline,invited_count,opened_by)
 select pg_temp.id('7'||n),pg_temp.id('5'||n),pg_temp.id('8'||n),pg_temp.id('9'||n),now()+interval '1 day',1,pg_temp.id('1') from generate_series(1,2) n;
insert into public.quotes(id,rfq_id,rfq_provider_id,provider_organization_id,created_by)
 select pg_temp.id('10'||n),pg_temp.id('7'||n),pg_temp.id('11'||n),pg_temp.id('b1'),pg_temp.id('1') from generate_series(1,2) n;
insert into public.quote_versions(id,quote_id,rfq_id,provider_organization_id,version_number,lifecycle_status,submitted_at,change_reason,currency,solution_fr,deliverables,warranty_fr,correction_terms_fr,proposed_start_date,duration_days,valid_until,subtotal_minor,tax_minor,total_minor,recurring_subtotal_minor,calculation_basis,content_hash,created_by)
 select pg_temp.id('12'||n),pg_temp.id('10'||n),pg_temp.id('7'||n),pg_temp.id('b1'),1,'SUBMITTED',now(),'Version de test','MAD','Solution de test proposée','["Livrable"]'::jsonb,'Garantie de test','Corrections de test',current_date,10,now()+interval '30 days',1000000,200000,1200000,0,'{}',repeat('a',64),pg_temp.id('1') from generate_series(1,2) n;
insert into public.contract_versions(id,contract_id,version,selected_quote_version_id,request_snapshot,quote_snapshot,clauses,price_minor,currency,commission_rule_snapshot,content_hash,change_reason,created_by)
 select pg_temp.id('13'||n),pg_temp.id('14'||n),1,pg_temp.id('12'||n),'{}','{}','{}',1200000,'MAD','{}',repeat('b',64),'Version de test',pg_temp.id('1') from generate_series(1,2) n;
insert into public.missions(id,contract_id,contract_version_id,client_organization_id,provider_organization_id,status,created_by)
 select pg_temp.id('15'||n),pg_temp.id('14'||n),pg_temp.id('13'||n),pg_temp.id('c1'),pg_temp.id('b1'),'COMPLETED',pg_temp.id('1') from generate_series(1,2) n;
set local session_replication_role=origin;

create function pg_temp.c(f text,client text,provider text,mission text) returns text language sql as $$
 select private.mission_commission_case_v3(case when f is null then null else pg_temp.id(f) end,pg_temp.id(client),pg_temp.id(provider),pg_temp.id(mission))->>'case_code'
$$;

select is(private.mission_library_code_v1(pg_temp.id('151')),'IT','the IT mission is read from its request');
select is(pg_temp.c('f001','c1','b1','151'),'E','IT mission, IT franchise: case E');
select throws_ok($$select pg_temp.c(null,'c1','b1','151')$$,'22023','INVALID_MISSION_COMMISSION_FRANCHISE','an IT mission cannot be split without the IT franchise');
select throws_ok($$select pg_temp.c('f002','c1','b1','151')$$,'22023','INVALID_MISSION_COMMISSION_FRANCHISE','an IT mission cannot be split with another franchise');
select is(pg_temp.c('f001','c1','b1','152'),'A','other mission, both brought by the IT franchise: case A');
select is(pg_temp.c('f001','c1','b2','152'),'B','other mission, one brought: case B');
select is(pg_temp.c('f001','c2','b2','152'),'D','other mission, nobody brought: case D');
select is(pg_temp.c('f001','c2','f1','152'),'C','other mission performed by the franchise operator: case C');
select is((select count(*)::int from public.mission_commission_rule_cases where case_code<>'E' and asma_matricia_numerator=0 and case_code in('A','B','C','D')),0,'every non-IT case leaves Mrs Asma a share');

-- Clients invités par un sous-traitant (F) puis commandant chez un autre (PRIME).
set local session_replication_role=replica;
insert into public.provider_client_referrals(invitation_id,provider_organization_id,client_organization_id,accepted_by)
 values(pg_temp.id('e5'),pg_temp.id('b1'),pg_temp.id('c3'),pg_temp.id('1'));
set local session_replication_role=origin;
create function pg_temp.s(k text,library text) returns text language sql as $$
 select string_agg((x->>'beneficiary_code')||':'||(x->>'amount_minor'),',' order by x->>'beneficiary_code')
 from jsonb_array_elements(private.mission_commission_compute_v3((select id from public.mission_commission_rule_versions where version=1),k,1200000,0,library)->'shares') x
$$;
select is(pg_temp.c('f001','c3','b1','151'),'F_FRANCHISE','IT mission, client invited by a provider the IT franchise brought');
select throws_ok($$select pg_temp.c(null,'c3','b1','151')$$,'22023','INVALID_MISSION_COMMISSION_FRANCHISE','an invited client on an IT mission still needs the IT franchise');
select is(pg_temp.s('F','IT'),'ASMA_MATRICIA:0,FRANCHISEE:60000,INVITING_PROVIDER:0,NEOXA_JALIL:60000','IT, case F: 10 % split between Hatim and NEOXA');
select is(pg_temp.s('F','MC457'),'ASMA_MATRICIA:60000,FRANCHISEE:0,INVITING_PROVIDER:0,NEOXA_JALIL:60000','non-IT, case F: unchanged');
select is(pg_temp.s('PRIME','IT'),'ASMA_MATRICIA:0,FRANCHISEE:100000,INVITING_PROVIDER:40000,NEOXA_JALIL:100000','IT, introduction bonus kept, Mrs Asma at zero');
select is(pg_temp.s('PRIME_FRANCHISE','IT'),'ASMA_MATRICIA:0,FRANCHISEE:100000,INVITING_PROVIDER:40000,NEOXA_JALIL:100000','IT, bonus with a franchise-brought provider: same IT split');

select is(pg_temp.s('F_FRANCHISE','IT'),'ASMA_MATRICIA:0,FRANCHISEE:60000,INVITING_PROVIDER:0,NEOXA_JALIL:60000','IT, case F with a franchise-brought provider: same IT split');
select * from finish();
rollback;
