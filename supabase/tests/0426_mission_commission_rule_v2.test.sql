begin;
set local search_path=public,private,extensions;
select plan(51);

-- Actors: two finance governors, an outsider, a client member, a provider owner (P3) and an invited client owner (C3).
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
select ('fc426000-0000-4000-8000-00000000000'||n)::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','commission-'||n||'-426@example.invalid','',now(),'{}','{}',now(),now(),'','','',''
from generate_series(1,6) n;
insert into public.platform_user_roles(user_id,role_code) values('fc426000-0000-4000-8000-000000000001','FINANCE_MANAGER'),('fc426000-0000-4000-8000-000000000002','FINANCE_MANAGER');

-- Organizations: clients C1..C5, providers P1..P3, OF standard franchise operator, OI IT operator.
create function pg_temp.org(p text) returns uuid language sql immutable as $$ select ('fc426100-0000-4000-8000-0000000000'||p)::uuid $$;
insert into public.organizations(id,legal_name,display_name,status,created_by)
select pg_temp.org(c),'MC426 '||c,'MC426 '||c,'ACTIVE','fc426000-0000-4000-8000-000000000001' from unnest(array['c1','c2','c3','c4','c5','a1','a2','a3','f1','f2']) c;
insert into public.organization_memberships(id,organization_id,user_id,status) values
 ('fc426200-0000-4000-8000-000000000001',pg_temp.org('c1'),'fc426000-0000-4000-8000-000000000004','ACTIVE'),
 ('fc426200-0000-4000-8000-000000000002',pg_temp.org('a3'),'fc426000-0000-4000-8000-000000000005','ACTIVE'),
 ('fc426200-0000-4000-8000-000000000003',pg_temp.org('c3'),'fc426000-0000-4000-8000-000000000006','ACTIVE');
insert into public.organization_member_roles(membership_id,role_code) values
 ('fc426200-0000-4000-8000-000000000001','CLIENT_OWNER'),('fc426200-0000-4000-8000-000000000002','PROVIDER_OWNER'),('fc426200-0000-4000-8000-000000000003','CLIENT_OWNER');

set local session_replication_role=replica;
insert into public.franchises(id,library_id,operator_organization_id,franchise_type,operator_code,territory_code,status,created_by) values
 ('fc426300-0000-4000-8000-000000000001','fc426900-0000-4000-8000-000000000001',pg_temp.org('f1'),'STANDARD','FRANCHISEE','MC426_STD','ACTIVE','fc426000-0000-4000-8000-000000000001'),
 ('fc426300-0000-4000-8000-000000000002','fc426900-0000-4000-8000-000000000001',pg_temp.org('f2'),'IT','HATIM_AHMITECH','MC426_IT','ACTIVE','fc426000-0000-4000-8000-000000000001');
-- Frozen franchise attribution: C1 and P1 accepted invitations of the standard franchise.
insert into public.franchise_network_referrals(invitation_id,source_franchise_id,prospect_id,target_organization_id,prospect_type,accepted_by) values
 ('fc426400-0000-4000-8000-000000000001','fc426300-0000-4000-8000-000000000001','fc426500-0000-4000-8000-000000000001',pg_temp.org('c1'),'CLIENT','fc426000-0000-4000-8000-000000000004'),
 ('fc426400-0000-4000-8000-000000000002','fc426300-0000-4000-8000-000000000001','fc426500-0000-4000-8000-000000000002',pg_temp.org('a1'),'PROVIDER','fc426000-0000-4000-8000-000000000001');
-- Frozen provider attribution: C4 invited by P3, C5 invited by P1 (C3 is invited through the functions below).
insert into public.provider_client_invitations(id,provider_organization_id,contact_email,locale,status,invited_by,registered_at) values
 ('fc426b00-0000-4000-8000-000000000004',pg_temp.org('a3'),'c4-426@example.invalid','fr','REGISTERED','fc426000-0000-4000-8000-000000000005',now()),
 ('fc426b00-0000-4000-8000-000000000005',pg_temp.org('a1'),'c5-426@example.invalid','fr','REGISTERED','fc426000-0000-4000-8000-000000000001',now());
insert into public.provider_client_referrals(invitation_id,provider_organization_id,client_organization_id,accepted_by) values
 ('fc426b00-0000-4000-8000-000000000004',pg_temp.org('a3'),pg_temp.org('c4'),'fc426000-0000-4000-8000-000000000001'),
 ('fc426b00-0000-4000-8000-000000000005',pg_temp.org('a1'),pg_temp.org('c5'),'fc426000-0000-4000-8000-000000000001');
-- Missions n (client, provider); payments of 10 000 MAD HT; 7 is paid after a rule change.
create temporary table mc426(n integer,c text,p text);
insert into mc426 values(1,'c1','a1'),(2,'c1','a2'),(3,'c2','f1'),(4,'c2','a2'),(5,'c2','a1'),(6,'c1','f1'),(7,'c2','f1'),
 (8,'c3','a3'),(9,'c3','a1'),(10,'c3','a2'),(11,'c4','a2'),(12,'c5','a1'),(13,'c4','a1');
create function pg_temp.pay(n integer) returns uuid language sql immutable as $$ select ('fc426a00-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
insert into public.missions(id,contract_id,contract_version_id,client_organization_id,provider_organization_id,status,created_by)
select ('fc426600-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,('fc426700-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,('fc426800-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 pg_temp.org(c),pg_temp.org(p),'COMPLETED','fc426000-0000-4000-8000-000000000001' from mc426;
insert into public.direct_client_provider_payments(id,client_organization_id,provider_organization_id,mission_id,contractual_amount_minor,declared_paid_minor,currency,paid_at,payment_method,provider_reference,confirmation_status,correlation_id,recorded_by)
select pg_temp.pay(n),pg_temp.org(c),pg_temp.org(p),('fc426600-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,1200000,1200000,'MAD',
 case when n=7 then clock_timestamp()+interval '2 days' else timestamptz '2026-12-06 00:00:01+01' end,'BANK_TRANSFER','MC426-PAY-'||n,'CONFIRMED',extensions.gen_random_uuid(),'fc426000-0000-4000-8000-000000000001'
from mc426;
set local session_replication_role=origin;

create function pg_temp.act_as(p_user text,p_aal text default 'aal2') returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal',p_aal)::text,true);
$$;
create function pg_temp.shares(n integer) returns bigint[] language sql as $$
 select array_agg(l.amount_minor order by array_position(array['FRANCHISEE','NEOXA_JALIL','ASMA_MATRICIA','INVITING_PROVIDER'],l.beneficiary_code))
 from public.mission_commission_ledger_entries l join public.mission_commission_allocations a on a.id=l.allocation_id where a.payment_evidence_id=pg_temp.pay(n)
$$;
create function pg_temp.fees() returns jsonb language sql as $$ select '[{"category":"PAYMENT_FEE","amount_minor":"30000","reference":"PSP-426"}]'::jsonb $$;
create function pg_temp.alloc(n integer,f text default null,fees jsonb default null) returns jsonb language sql as $$
 select public.allocate_mission_commission_v2(pg_temp.pay(n),f::uuid,1000000,coalesce(fees,pg_temp.fees()),'mc426-key-alloc-'||n)
$$;
create function pg_temp.cases(b_asma integer default 5) returns jsonb language sql as $$ select jsonb_build_object(
 'A',jsonb_build_object('franchisee',1,'neoxa_jalil',1,'asma_matricia',1,'inviting_provider',0,'denominator',3),
 'B',jsonb_build_object('franchisee',2,'neoxa_jalil',5,'asma_matricia',b_asma,'inviting_provider',0,'denominator',12),
 'C',jsonb_build_object('franchisee',2,'neoxa_jalil',5,'asma_matricia',5,'inviting_provider',0,'denominator',12),
 'D',jsonb_build_object('franchisee',0,'neoxa_jalil',1,'asma_matricia',1,'inviting_provider',0,'denominator',2),
 'E',jsonb_build_object('franchisee',1,'neoxa_jalil',1,'asma_matricia',0,'inviting_provider',0,'denominator',2),
 'F',jsonb_build_object('franchisee',0,'neoxa_jalil',1,'asma_matricia',1,'inviting_provider',0,'denominator',2),
 'F_FRANCHISE',jsonb_build_object('franchisee',2,'neoxa_jalil',5,'asma_matricia',5,'inviting_provider',0,'denominator',12),
 'PRIME',jsonb_build_object('franchisee',0,'neoxa_jalil',5,'asma_matricia',5,'inviting_provider',2,'denominator',12),
 'PRIME_FRANCHISE',jsonb_build_object('franchisee',2,'neoxa_jalil',4,'asma_matricia',4,'inviting_provider',2,'denominator',12)) $$;

select ok(not has_function_privilege('anon','public.propose_mission_commission_rule_v2(integer,integer,jsonb,text[],timestamptz,text,text,uuid)','EXECUTE'),'anonymous visitors cannot propose a rule');
select is((select array[commission_rate_bps,provider_client_commission_rate_bps] from public.mission_commission_rule_versions where version=1),array[2000,1000],'seed V2: commission 20 %, provider-invited client 10 %');
select is((select array[franchisee_numerator,neoxa_jalil_numerator,asma_matricia_numerator,inviting_provider_numerator,denominator] from public.mission_commission_rule_cases c join public.mission_commission_rule_versions v on v.id=c.rule_version_id where v.version=1 and case_code='PRIME_FRANCHISE'),array[2,4,4,2,12],'seed V2: bonus with franchise is 1/6, 1/3, 1/3, 1/6');

-- "Inviter mon client": P3 invites C3, C3 accepts; the origin is frozen.
select pg_temp.act_as('fc426000-0000-4000-8000-000000000005');
select is(public.invite_provider_client_v1(pg_temp.org('a3'),'fc426b00-0000-4000-8000-000000000003','commission-6-426@example.invalid','fr',repeat('c',64),'mc426-key-invite')->>'outcome','PROVIDER_CLIENT_INVITATION_QUEUED','a provider invites its own client');
select is((select count(*) from public.event_outbox where event_type='ProviderClientInvitationQueuedV1' and aggregate_id='fc426b00-0000-4000-8000-000000000003'),1::bigint,'the invitation is queued in the outbox');
update public.provider_client_invitations set sent_at=now(),provider_message_id='msg-426',delivery_mode='EXTERNAL' where id='fc426b00-0000-4000-8000-000000000003';
select pg_temp.act_as('fc426000-0000-4000-8000-000000000006');
select throws_ok($$select public.accept_provider_client_invitation_v1('fc426b00-0000-4000-8000-000000000003',repeat('d',64),pg_temp.org('c3'),'mc426-key-accept-bad')$$,'42501','PROVIDER_CLIENT_RECIPIENT_DENIED','a wrong token is refused');
select is(public.accept_provider_client_invitation_v1('fc426b00-0000-4000-8000-000000000003',repeat('c',64),pg_temp.org('c3'),'mc426-key-accept')->>'outcome','PROVIDER_CLIENT_REFERRAL_REGISTERED','the invited client accepts');
select throws_ok($$update public.provider_client_referrals set provider_organization_id=pg_temp.org('a1') where client_organization_id=pg_temp.org('c3')$$,'55000','IMMUTABLE_MISSION_COMMISSION_RECORD','the provider attribution never changes');

select pg_temp.act_as('fc426000-0000-4000-8000-000000000003');
select throws_ok($$select pg_temp.alloc(1,'fc426300-0000-4000-8000-000000000001')$$,'42501','MISSION_COMMISSION_ALLOCATION_DENIED','an outsider cannot allocate');
select pg_temp.act_as('fc426000-0000-4000-8000-000000000001','aal1');
select throws_ok($$select pg_temp.alloc(1,'fc426300-0000-4000-8000-000000000001')$$,'42501','MISSION_COMMISSION_ALLOCATION_DENIED','allocation requires MFA (AAL2)');

select pg_temp.act_as('fc426000-0000-4000-8000-000000000001');
select set_config('test.a',pg_temp.alloc(1,'fc426300-0000-4000-8000-000000000001')::text,true);
select is(current_setting('test.a')::jsonb->>'case_code','A','client and provider brought: case A');
select is(pg_temp.shares(1),array[56667,56667,56666,0]::bigint[],'case A: 566.67 / 566.67 / 566.66');
select is((select array[commission_minor,fees_minor,net_commission_minor,subcontractor_minor] from public.mission_commission_allocations where payment_evidence_id=pg_temp.pay(1)),array[200000,30000,170000,800000]::bigint[],'commission 2 000, fees 300, net 1 700, subcontractor 8 000');
select is(pg_temp.alloc(1,'fc426300-0000-4000-8000-000000000001'),current_setting('test.a')::jsonb,'replaying the same key is idempotent');
select throws_ok($$select public.allocate_mission_commission_v2(pg_temp.pay(1),'fc426300-0000-4000-8000-000000000001',1000000,pg_temp.fees(),'mc426-key-a-bis')$$,'23505','MISSION_COMMISSION_ALREADY_ALLOCATED','a payment is allocated only once');
select is(pg_temp.alloc(2,'fc426300-0000-4000-8000-000000000001')->>'case_code','B','only the client brought: case B');
select is(pg_temp.shares(2),array[28333,70834,70833,0]::bigint[],'case B: 283.33 / 708.34 / 708.33');
select is(pg_temp.alloc(3,'fc426300-0000-4000-8000-000000000001')->>'case_code','C','franchise performs the mission: case C');
select is(pg_temp.shares(3),array[28333,70834,70833,0]::bigint[],'case C: 283.33 / 708.34 / 708.33');
select is(pg_temp.alloc(4,'fc426300-0000-4000-8000-000000000001')->>'case_code','D','nobody brought: case D');
select is(pg_temp.shares(4),array[0,85000,85000,0]::bigint[],'case D: 0 / 850 / 850');
select is(pg_temp.alloc(5,'fc426300-0000-4000-8000-000000000002')->>'case_code','E','IT franchise: case E');
select is(pg_temp.shares(5),array[85000,85000,0,0]::bigint[],'case E: 850 Hatim / 850 / 0');

-- Case F and the one-time introduction bonus.
select is(pg_temp.alloc(8)->>'case_code','F','mission with the provider that invited the client: case F');
select is((select array[commission_minor,net_commission_minor,subcontractor_minor] from public.mission_commission_allocations where payment_evidence_id=pg_temp.pay(8)),array[100000,70000,900000]::bigint[],'case F: commission 1 000, net 700, subcontractor 9 000');
select is(pg_temp.shares(8),array[0,35000,35000,0]::bigint[],'case F: 350 / 350');
select is(pg_temp.alloc(12)->>'case_code','F_FRANCHISE','case F with a franchise-brought provider');
select is(pg_temp.shares(12),array[11666,29167,29167,0]::bigint[],'case F with franchise: 1/6, 5/12, 5/12 of 700');
select is(pg_temp.alloc(11)->>'case_code','PRIME','invited client orders from another provider: introduction bonus');
select is(pg_temp.shares(11),array[0,70834,70833,28333]::bigint[],'bonus: 283.33 to the inviter, 708.34 / 708.33');
select is(pg_temp.alloc(13)->>'case_code','D','second mission with another provider: no bonus');
select is(pg_temp.shares(13),array[0,85000,85000,0]::bigint[],'second mission: normal split');
select is(pg_temp.alloc(9)->>'case_code','PRIME_FRANCHISE','bonus when a franchise brought the realizing provider');
select is(pg_temp.shares(9),array[28333,56667,56667,28333]::bigint[],'bonus with franchise: 1/6, 1/3, 1/3, 1/6');
select is(pg_temp.alloc(10)->>'case_code','D','the bonus is paid once per invited client');
select throws_ok($$insert into public.mission_commission_introduction_bonuses(client_organization_id,inviting_provider_organization_id,allocation_id)
 values(pg_temp.org('c3'),pg_temp.org('a3'),(select id from public.mission_commission_allocations where payment_evidence_id=pg_temp.pay(10)))$$,'23505',null,'a second bonus for the same client is rejected by the database');
select is((select count(*) from public.mission_commission_allocations a where a.payment_evidence_id::text like 'fc426a00%' and a.net_commission_minor<>(select sum(amount_minor) from public.mission_commission_ledger_entries l where l.allocation_id=a.id)),0::bigint,'rounding: every split sums exactly to the net commission');
select throws_ok($$update public.mission_commission_ledger_entries set amount_minor=0 where allocation_id=(select id from public.mission_commission_allocations where payment_evidence_id=pg_temp.pay(1))$$,'55000','IMMUTABLE_MISSION_COMMISSION_RECORD','the ledger is immutable');
select throws_ok($$select pg_temp.alloc(6,'fc426300-0000-4000-8000-000000000001','[{"category":"MARKETING","amount_minor":"100","reference":"X-426"}]')$$,'22023','INVALID_MISSION_COMMISSION_FEE','only versioned fee categories are deducted');

-- Rule administration.
select throws_ok($$select public.propose_mission_commission_rule_v2(2000,1000,pg_temp.cases(4),array['PAYMENT_FEE'],clock_timestamp(),'Parts incomplètes de recette 426','mc426-key-bad-sum')$$,
 '22023','MISSION_COMMISSION_SHARES_MUST_TOTAL_100','shares that do not total 100 % are refused');
select throws_ok($$select public.propose_mission_commission_rule_v2(2000,10001,pg_temp.cases(),array['PAYMENT_FEE'],clock_timestamp(),'Taux hors bornes de recette 426','mc426-key-bad-rate')$$,'22023','MISSION_COMMISSION_RATE_OUT_OF_RANGE','a rate above 100 % is refused');
select throws_ok($$select public.propose_mission_commission_rule_v2(2000,1000,pg_temp.cases(),array['PAYMENT_FEE'],clock_timestamp(),'court','mc426-key-no-reason')$$,'22023','INVALID_MISSION_COMMISSION_RULE','a reason is mandatory');
select set_config('test.p',public.propose_mission_commission_rule_v2(1500,1000,pg_temp.cases(),array['PAYMENT_FEE','MISSION_REFUND'],clock_timestamp(),'Nouvelle version de recette 426','mc426-key-propose')::text,true);
select is(current_setting('test.p')::jsonb->>'outcome','MISSION_COMMISSION_RULE_PROPOSED','a governor proposes a new version');
select throws_ok($$select public.decide_mission_commission_rule_v2((current_setting('test.p')::jsonb->>'rule_version_id')::uuid,current_setting('test.p')::jsonb->>'content_hash',true,'Auto-validation de recette 426','mc426-key-self')$$,
 '42501','MISSION_COMMISSION_INDEPENDENT_REVIEW_REQUIRED','the author cannot approve without the single-admin bootstrap');
select pg_temp.act_as('fc426000-0000-4000-8000-000000000002');
select is(public.decide_mission_commission_rule_v2((current_setting('test.p')::jsonb->>'rule_version_id')::uuid,current_setting('test.p')::jsonb->>'content_hash',true,'Seconde validation de recette 426','mc426-key-approve')->>'outcome','MISSION_COMMISSION_RULE_APPROVED','a second governor approves');
select is((select count(*) from public.event_outbox where aggregate_id=current_setting('test.p')::jsonb->>'rule_version_id' and event_type in('MissionCommissionRuleProposedV2','MissionCommissionRuleApprovedV2')),2::bigint,'proposal and approval emit outbox events');
select is((pg_temp.alloc(7,null,'[]')->>'commission_minor')::bigint,150000::bigint,'a payment after the change uses the new version');
select is((pg_temp.alloc(6,null,'[]')->>'commission_minor')::bigint,200000::bigint,'a payment made before the change keeps the version in force when paid');
select is((select v.version from public.mission_commission_allocations a join public.mission_commission_rule_versions v on v.id=a.rule_version_id where a.payment_evidence_id=pg_temp.pay(1)),1,'earlier allocations keep their original version');

-- Isolation: neither the outsider nor a client member reads the split.
select pg_temp.act_as('fc426000-0000-4000-8000-000000000004');
set local role authenticated;
select set_config('test.visible',(select count(*) from public.mission_commission_allocations)::text,true);
reset role;
select is(current_setting('test.visible'),'0','a client member cannot read commission allocations');
select pg_temp.act_as('fc426000-0000-4000-8000-000000000003');
select throws_ok($$select public.get_mission_commission_rules_v2()$$,'42501','MISSION_COMMISSION_RULE_READ_DENIED','an outsider cannot read the rule screen');

select * from finish();
rollback;
