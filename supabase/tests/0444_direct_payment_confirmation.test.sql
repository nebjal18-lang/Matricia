begin;
set local search_path=public,private,extensions;
select plan(16);

-- Acteurs : gouverneur finance, propriétaire client (déclarant), propriétaire sous-traitant (décideur), tiers.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
select ('fc444000-0000-4000-8000-00000000000'||n)::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','dpay-'||n||'-444@example.invalid','',now(),'{}','{}',now(),now(),'','','',''
from generate_series(1,4) n;
insert into public.platform_user_roles(user_id,role_code) values('fc444000-0000-4000-8000-000000000001','FINANCE_MANAGER');

create function pg_temp.org(p text) returns uuid language sql immutable as $$ select ('fc444100-0000-4000-8000-0000000000'||p)::uuid $$;
insert into public.organizations(id,legal_name,display_name,status,created_by)
select pg_temp.org(c),'DP444 '||c,'DP444 '||c,'ACTIVE','fc444000-0000-4000-8000-000000000001' from unnest(array['c1','a1','b1']) c;
insert into public.organization_memberships(id,organization_id,user_id,status) values
 ('fc444200-0000-4000-8000-000000000001',pg_temp.org('c1'),'fc444000-0000-4000-8000-000000000002','ACTIVE'),
 ('fc444200-0000-4000-8000-000000000002',pg_temp.org('a1'),'fc444000-0000-4000-8000-000000000003','ACTIVE'),
 ('fc444200-0000-4000-8000-000000000003',pg_temp.org('b1'),'fc444000-0000-4000-8000-000000000004','ACTIVE');
insert into public.organization_member_roles(membership_id,role_code) values
 ('fc444200-0000-4000-8000-000000000001','CLIENT_OWNER'),('fc444200-0000-4000-8000-000000000002','PROVIDER_OWNER'),('fc444200-0000-4000-8000-000000000003','PROVIDER_OWNER');

-- Missions et paiements déclarés (la table des paiements est immuable : on l'alimente en mode réplica, comme le test 0426).
set local session_replication_role=replica;
insert into public.missions(id,contract_id,contract_version_id,client_organization_id,provider_organization_id,status,created_by)
select ('fc444600-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,('fc444700-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,('fc444800-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 pg_temp.org('c1'),pg_temp.org('a1'),'COMPLETED','fc444000-0000-4000-8000-000000000001' from generate_series(1,4) n;
create function pg_temp.pay(n integer) returns uuid language sql immutable as $$ select ('fc444a00-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
-- 1, 2, 3 : déclarés par le client ; 4 : déclaré par le sous-traitant lui-même.
insert into public.direct_client_provider_payments(id,client_organization_id,provider_organization_id,mission_id,contractual_amount_minor,declared_paid_minor,currency,paid_at,payment_method,provider_reference,confirmation_status,correlation_id,recorded_by)
select pg_temp.pay(n),pg_temp.org('c1'),pg_temp.org('a1'),('fc444600-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,1200000,1200000,'MAD',timestamptz '2026-12-06 00:00:01+01','BANK_TRANSFER','DP444-PAY-'||n,'DECLARED',extensions.gen_random_uuid(),
 case when n=4 then 'fc444000-0000-4000-8000-000000000003' else 'fc444000-0000-4000-8000-000000000002' end::uuid from generate_series(1,4) n;
set local session_replication_role=origin;

create function pg_temp.act_as(p_user text,p_aal text default 'aal2') returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal',p_aal)::text,true);
$$;
create function pg_temp.decide(n integer,ok boolean,reason text,key text) returns jsonb language sql as $$
 select public.confirm_direct_client_provider_payment_v1(pg_temp.pay(n),ok,reason,key)
$$;

-- 1. Un paiement seulement déclaré ne peut pas être réparti.
select pg_temp.act_as('fc444000-0000-4000-8000-000000000001');
select throws_ok($$select public.allocate_mission_commission_v2(pg_temp.pay(1),null,1000000,'[]'::jsonb,'dp444-alloc-too-early')$$,'22023','INVALID_MISSION_COMMISSION_ALLOCATION','un paiement déclaré n''est pas encore réparti');
select is(jsonb_array_length(public.list_commission_allocation_candidates_v1(50)),0,'aucun paiement confirmé : la file est vide');

-- 2. Droits : tiers, déclarant et motif trop court sont refusés.
select pg_temp.act_as('fc444000-0000-4000-8000-000000000004','aal1');
select throws_ok($$select pg_temp.decide(1,true,'Réception vérifiée sur le relevé bancaire','dp444-key-outsider')$$,'42501','DIRECT_PAYMENT_DECISION_DENIED','un tiers ne décide pas');
select pg_temp.act_as('fc444000-0000-4000-8000-000000000002','aal1');
select throws_ok($$select pg_temp.decide(1,true,'Je confirme mon propre paiement ici','dp444-key-client')$$,'42501','DIRECT_PAYMENT_DECISION_DENIED','le client déclarant ne décide pas');
select pg_temp.act_as('fc444000-0000-4000-8000-000000000003','aal1');
select throws_ok($$select pg_temp.decide(1,true,'court','dp444-key-short')$$,'22023','INVALID_DIRECT_PAYMENT_DECISION','un motif trop court est refusé');
select throws_ok($$select pg_temp.decide(4,true,'Déclaré par moi-même, à refuser','dp444-key-self')$$,'22023','DIRECT_PAYMENT_NOT_DECIDABLE','un paiement déclaré par le sous-traitant n''est pas décidable par lui');

-- 3. Le sous-traitant confirme ; rejouer la même clé renvoie le même résultat ; une seconde décision est refusée.
select is(pg_temp.decide(1,true,'Virement reçu et visible sur le relevé bancaire','dp444-key-ok')->>'outcome','DIRECT_PAYMENT_CONFIRMED','le sous-traitant confirme la réception');
select is(pg_temp.decide(1,true,'Virement reçu et visible sur le relevé bancaire','dp444-key-ok')->>'outcome','DIRECT_PAYMENT_CONFIRMED','la même clé rejoue le même résultat');
select throws_ok($$select pg_temp.decide(1,false,'Finalement je conteste cette réception','dp444-key-second')$$,'23505','DIRECT_PAYMENT_ALREADY_DECIDED','une seule décision par paiement');
select is(pg_temp.decide(2,false,'Montant reçu inférieur au montant déclaré','dp444-key-dispute')->>'outcome','DIRECT_PAYMENT_DISPUTED','le sous-traitant peut contester');
select throws_ok($$update public.direct_payment_decisions_v1 set reason='Modification interdite de la décision' where payment_id=pg_temp.pay(1)$$,null,null,'la décision est immuable');

-- 4. La finance voit le paiement confirmé et le répartit ; le contesté n'y figure pas.
select pg_temp.act_as('fc444000-0000-4000-8000-000000000001');
select is((select jsonb_agg(e->>'payment_id') from jsonb_array_elements(public.list_commission_allocation_candidates_v1(50)) e),to_jsonb(array[pg_temp.pay(1)::text]),'seul le paiement confirmé est proposé à la répartition');
select throws_ok($$select public.allocate_mission_commission_v2(pg_temp.pay(2),null,1000000,'[]'::jsonb,'dp444-alloc-disputed')$$,'22023','INVALID_MISSION_COMMISSION_ALLOCATION','un paiement contesté n''est pas réparti');
select is(public.allocate_mission_commission_v2(pg_temp.pay(1),null,1000000,'[]'::jsonb,'dp444-alloc-ok')->>'outcome','MISSION_COMMISSION_ALLOCATED','la commission du paiement confirmé est répartie');
select is(jsonb_array_length(public.list_commission_allocation_candidates_v1(50)),0,'le paiement réparti quitte la file');

-- 5. Un tiers ne lit pas la file.
select pg_temp.act_as('fc444000-0000-4000-8000-000000000004');
select throws_ok($$select public.list_commission_allocation_candidates_v1(50)$$,'42501','MISSION_COMMISSION_READ_DENIED','la file est réservée à la finance');

select * from finish();
rollback;
