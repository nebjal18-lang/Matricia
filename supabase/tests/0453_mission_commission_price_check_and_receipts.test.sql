begin;
set local search_path=public,private,extensions;
select plan(19);

-- Acteurs : finance, propriétaire client (déclarant), propriétaire sous-traitant (décideur), tiers.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
select ('fc453000-0000-4000-8000-00000000000'||n)::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','crec-'||n||'-453@example.invalid','',now(),'{}','{}',now(),now(),'','','',''
from generate_series(1,4) n;
insert into public.platform_user_roles(user_id,role_code) values('fc453000-0000-4000-8000-000000000001','FINANCE_MANAGER');

create function pg_temp.org(p text) returns uuid language sql immutable as $$ select ('fc453100-0000-4000-8000-0000000000'||p)::uuid $$;
insert into public.organizations(id,legal_name,display_name,status,created_by)
select pg_temp.org(c),'CR453 '||c,'CR453 '||c,'ACTIVE','fc453000-0000-4000-8000-000000000001' from unnest(array['c1','a1','b1']) c;
insert into public.organization_memberships(id,organization_id,user_id,status) values
 ('fc453200-0000-4000-8000-000000000001',pg_temp.org('c1'),'fc453000-0000-4000-8000-000000000002','ACTIVE'),
 ('fc453200-0000-4000-8000-000000000002',pg_temp.org('a1'),'fc453000-0000-4000-8000-000000000003','ACTIVE'),
 ('fc453200-0000-4000-8000-000000000003',pg_temp.org('b1'),'fc453000-0000-4000-8000-000000000004','ACTIVE');
insert into public.organization_member_roles(membership_id,role_code) values
 ('fc453200-0000-4000-8000-000000000001','CLIENT_OWNER'),('fc453200-0000-4000-8000-000000000002','PROVIDER_OWNER'),('fc453200-0000-4000-8000-000000000003','PROVIDER_OWNER');

-- Contrat signé avec un devis à 20 % de TVA : 10 000 HT, 12 000 TTC. Paiement TTC déclaré et confirmé.
set local session_replication_role=replica;
insert into public.contract_versions(id,contract_id,version,selected_quote_version_id,request_snapshot,quote_snapshot,clauses,price_minor,currency,commission_rule_snapshot,content_hash,change_reason,created_by)
values('fc453800-0000-4000-8000-000000000001','fc453700-0000-4000-8000-000000000001',1,'fc453900-0000-4000-8000-000000000001',
 jsonb_build_object('service_version_id','fc453901-0000-4000-8000-000000000001'),'{}','{}',1200000,'MAD','{}',repeat('a',64),'Contrat de test','fc453000-0000-4000-8000-000000000001');
insert into public.quote_items(quote_version_id,line_number,item_kind,label_fr,quantity,unit_code,unit_price_minor,subtotal_minor,tax_rule_version_id,tax_rate_basis_points,tax_minor,total_minor)
values('fc453900-0000-4000-8000-000000000001',1,'ONE_TIME','Forfait de test',1,'FORFAIT',1000000,1000000,'fc453902-0000-4000-8000-000000000001',2000,200000,1200000);
insert into public.missions(id,contract_id,contract_version_id,client_organization_id,provider_organization_id,status,created_by)
values('fc453600-0000-4000-8000-000000000001','fc453700-0000-4000-8000-000000000001','fc453800-0000-4000-8000-000000000001',pg_temp.org('c1'),pg_temp.org('a1'),'COMPLETED','fc453000-0000-4000-8000-000000000001');
insert into public.direct_client_provider_payments(id,client_organization_id,provider_organization_id,mission_id,contract_version_id,contractual_amount_minor,declared_paid_minor,currency,paid_at,payment_method,provider_reference,confirmation_status,correlation_id,recorded_by)
values('fc453a00-0000-4000-8000-000000000001',pg_temp.org('c1'),pg_temp.org('a1'),'fc453600-0000-4000-8000-000000000001','fc453800-0000-4000-8000-000000000001',
 1200000,1200000,'MAD',timestamptz '2026-12-06 12:00:00+00','BANK_TRANSFER','CR453-PAY-1','CONFIRMED',extensions.gen_random_uuid(),'fc453000-0000-4000-8000-000000000002');
set local session_replication_role=origin;

create function pg_temp.act_as(p_user text,p_aal text default 'aal2') returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal',p_aal)::text,true);
$$;
create function pg_temp.alloc_id() returns uuid language sql stable as $$
 select id from public.mission_commission_allocations where payment_evidence_id='fc453a00-0000-4000-8000-000000000001'
$$;
create function pg_temp.receive(amount bigint,ref text,key text,day date default date '2026-12-07') returns jsonb language sql as $$
 select public.record_mission_commission_receipt_v1(pg_temp.alloc_id(),amount,day,'BANK_TRANSFER',ref,key)
$$;

-- 1. Le prix HT proposé vient du devis ; le montant TTC saisi comme HT est refusé.
select pg_temp.act_as('fc453000-0000-4000-8000-000000000001');
select is((select e->>'suggested_price_ex_tax_minor' from jsonb_array_elements(public.list_commission_allocation_candidates_v1(200)) e where e->>'payment_id'='fc453a00-0000-4000-8000-000000000001'),'1000000','le prix HT proposé est la part HT du paiement');
select throws_ok($$select public.allocate_mission_commission_v2('fc453a00-0000-4000-8000-000000000001',null,1200000,'[]'::jsonb,'cr453-alloc-ttc')$$,'22023','MISSION_COMMISSION_PRICE_ABOVE_CONTRACT','le montant TTC saisi comme HT est refusé');
select throws_ok($$select public.allocate_mission_commission_v2('fc453a00-0000-4000-8000-000000000001',null,1000001,'[]'::jsonb,'cr453-alloc-above')$$,'22023','MISSION_COMMISSION_PRICE_ABOVE_CONTRACT','un centime au-dessus de la part HT est refusé');
select is(public.allocate_mission_commission_v2('fc453a00-0000-4000-8000-000000000001',null,1000000,'[]'::jsonb,'cr453-alloc-ok')->>'commission_minor','200000','la part HT exacte est répartie : 20 %');

-- 2. La commission apparaît à encaisser.
select is((select e->>'outstanding_minor' from jsonb_array_elements(public.list_mission_commission_receivables_v1(200)) e where e->>'allocation_id'=pg_temp.alloc_id()::text),'200000','la commission répartie est à encaisser');

-- 3. Droits et contrôles.
select pg_temp.act_as('fc453000-0000-4000-8000-000000000001','aal1');
select throws_ok($$select pg_temp.receive(200000,'CR453-VIR-1','cr453-receipt-aal1')$$,'42501','MISSION_COMMISSION_RECEIPT_DENIED','la double authentification est exigée');
select pg_temp.act_as('fc453000-0000-4000-8000-000000000003');
select throws_ok($$select pg_temp.receive(200000,'CR453-VIR-1','cr453-receipt-provider')$$,'42501','MISSION_COMMISSION_RECEIPT_DENIED','le sous-traitant ne marque pas sa commission payée');
select pg_temp.act_as('fc453000-0000-4000-8000-000000000001');
select throws_ok($$select pg_temp.receive(200000,'CR453-VIR-1','cr453-receipt-early',date '2026-12-05')$$,'22023','INVALID_MISSION_COMMISSION_RECEIPT','pas avant le paiement du client');
select throws_ok($$select pg_temp.receive(200000,'CR453-VIR-1','cr453-receipt-future',current_date+3)$$,'22023','INVALID_MISSION_COMMISSION_RECEIPT','pas dans le futur');

-- 4. Encaissement en deux fois, rejeu sûr, doublon et dépassement refusés.
select is(pg_temp.receive(50000,'CR453-VIR-1','cr453-receipt-part1')->>'outstanding_minor','150000','un encaissement partiel laisse le reste dû');
select is(pg_temp.receive(50000,'CR453-VIR-1','cr453-receipt-part1')->>'outstanding_minor','150000','la même clé rejoue le même résultat');
select throws_ok($$select pg_temp.receive(50000,'CR453-VIR-1','cr453-receipt-dup')$$,'23505','MISSION_COMMISSION_RECEIPT_DUPLICATE','la même référence n''est pas comptée deux fois');
select throws_ok($$select pg_temp.receive(150001,'CR453-VIR-2','cr453-receipt-over')$$,'23514','MISSION_COMMISSION_RECEIPT_ABOVE_DUE','pas plus que la commission due');
select is(pg_temp.receive(150000,'CR453-VIR-2','cr453-receipt-part2')->>'outstanding_minor','0','le solde est encaissé');
select is((select count(*)::integer from jsonb_array_elements(public.list_mission_commission_receivables_v1(200)) e where e->>'allocation_id'=pg_temp.alloc_id()::text),0,'la commission encaissée quitte la liste');

-- 5. Trace, immutabilité et lecture.
select is((select count(*)::integer from public.audit_events where action='finance.mission_commission.receipt.recorded' and organization_id=pg_temp.org('a1')),2,'chaque encaissement est audité');
select is((select count(*)::integer from public.event_outbox where event_type='MissionCommissionReceiptRecordedV1' and organization_id=pg_temp.org('a1')),2,'chaque encaissement est publié');
select throws_ok($$update public.mission_commission_receipts_v1 set amount_minor=1$$,null,null,'un encaissement est immuable');
select pg_temp.act_as('fc453000-0000-4000-8000-000000000004');
select throws_ok($$select public.list_mission_commission_receivables_v1(50)$$,'42501','MISSION_COMMISSION_READ_DENIED','la liste est réservée à la finance');

select * from finish();
rollback;
