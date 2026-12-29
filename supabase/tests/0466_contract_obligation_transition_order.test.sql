begin;
set local search_path=public,extensions,pg_temp;
select no_plan();
grant usage on schema extensions to authenticated;

-- Suite d'une obligation : la base refuse tout événement hors de son ordre, même par appel direct.
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('04660000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.h(c text) returns text language sql immutable as $$ select repeat(c,64) $$;
create function pg_temp.act(n integer) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.u(n),'role','authenticated','aal','aal2')::text,true)
$$;
-- Le débiteur (2) et le bénéficiaire (1) ; le motif est constant, seuls l'obligation, l'étape, la clé et la preuve changent.
create function pg_temp.step(p_actor integer,p_obligation integer,p_event text,p_key text,p_hash text default '5') returns jsonb language plpgsql as $$
begin
 perform pg_temp.act(p_actor);
 return public.record_contract_obligation_delivery_v41(pg_temp.u(p_obligation),p_event,pg_temp.h(p_hash),'Étape de test',p_key);
end$$;
create function pg_temp.refused(p_actor integer,p_obligation integer,p_event text,p_description text) returns text language sql as $$
 select throws_ok(format('select pg_temp.step(%s,%s,%L,%L)',p_actor,p_obligation,p_event,'t466-ko-'||p_obligation||'-'||p_event),
  '55000','CONTRACT_OBLIGATION_TRANSITION_DENIED',p_description)
$$;
create temp table t466(k text primary key,v jsonb);
grant all on t466 to authenticated;

insert into auth.users(id,email) select pg_temp.u(n),'u'||n||'-466@example.invalid' from generate_series(1,2) n;

set local session_replication_role=replica;
insert into public.organizations(id,legal_name,display_name,country_code,status,created_by) values
 (pg_temp.u(11),'TEST466 Client','TEST466 Client','MA','ACTIVE',pg_temp.u(1)),
 (pg_temp.u(12),'TEST466 Prestataire','TEST466 Prestataire','MA','ACTIVE',pg_temp.u(2));
insert into public.organization_memberships(id,organization_id,user_id,status) values
 (pg_temp.u(21),pg_temp.u(11),pg_temp.u(1),'ACTIVE'),(pg_temp.u(22),pg_temp.u(12),pg_temp.u(2),'ACTIVE');
insert into public.organization_member_roles(membership_id,role_code,granted_by) values
 (pg_temp.u(21),'CLIENT_OWNER',pg_temp.u(1)),(pg_temp.u(22),'PROVIDER_OWNER',pg_temp.u(2));
insert into public.contracts(id,client_organization_id,provider_organization_id,created_by)
 values (pg_temp.u(40),pg_temp.u(11),pg_temp.u(12),pg_temp.u(1));
insert into public.contract_versions(id,contract_id,version,selected_quote_version_id,request_snapshot,quote_snapshot,clauses,price_minor,currency,commission_rule_snapshot,content_hash,change_reason,created_by)
 values (pg_temp.u(41),pg_temp.u(40),1,pg_temp.u(42),'{}','{}','{}',100000,'MAD','{}',pg_temp.h('4'),'Version de test',pg_temp.u(1));
-- Une obligation par parcours, toutes dues par le prestataire au client.
insert into public.contract_obligation_definitions(id,contract_id,contract_version_id,obligation_key,obligor_organization_id,beneficiary_organization_id,due_rule,acceptance_rule,notice_rule,content_hash,created_by)
 select pg_temp.u(n),pg_temp.u(40),pg_temp.u(41),'OBL_'||n,pg_temp.u(12),pg_temp.u(11),'{}','{}','{}',pg_temp.h('3'),pg_temp.u(1) from generate_series(51,54) n;
set local session_replication_role=origin;

set local role authenticated;

-- Parcours 51 : rien ne se constate avant la preuve, rien ne suit la réception acceptée.
select pg_temp.refused(1,51,'ACCEPTED','nothing is accepted without submitted evidence');
select pg_temp.refused(1,51,'REJECTED','nothing is rejected without submitted evidence');
select pg_temp.refused(1,51,'BREACHED','no breach before the obligation falls due');
select pg_temp.refused(2,51,'CURED','nothing is cured without a breach');
select lives_ok($$select pg_temp.step(2,51,'BECAME_DUE','t466-51-due')$$,'the obligation falls due');
select pg_temp.refused(2,51,'BECAME_DUE','it falls due only once');
select lives_ok($$insert into t466 values('proof',pg_temp.step(2,51,'EVIDENCE_SUBMITTED','t466-51-proof','6'))$$,'the obligor submits evidence');
select pg_temp.refused(2,51,'EVIDENCE_SUBMITTED','a delivery under review is not replaced');
select pg_temp.refused(1,51,'WAIVED','a delivery under review is decided, not waived');
select pg_temp.refused(1,51,'BREACHED','a delivery under review is decided, not breached');
select throws_ok($$select pg_temp.step(1,51,'ACCEPTED','t466-51-wrong-ok','7')$$,'PT409','CONTRACT_OBLIGATION_EVIDENCE_CHANGED','acceptance carries the fingerprint of the latest evidence');
select throws_ok($$select pg_temp.step(1,51,'REJECTED','t466-51-wrong-ko','7')$$,'PT409','CONTRACT_OBLIGATION_EVIDENCE_CHANGED','refusal carries the fingerprint of the latest evidence');
select lives_ok($$insert into t466 values('ok',pg_temp.step(1,51,'ACCEPTED','t466-51-accept','6'))$$,'the beneficiary accepts the evidence read');
select pg_temp.refused(1,51,'BREACHED','no breach after an accepted delivery');
select pg_temp.refused(1,51,'WAIVED','an accepted delivery is closed');
select pg_temp.refused(1,51,'ACCEPTED','a delivery is accepted only once');
select pg_temp.refused(2,51,'EVIDENCE_SUBMITTED','no new evidence after acceptance');

-- Rejeu : même clé, même réponse, alors que l'état ne permet plus l'étape.
select is(pg_temp.step(2,51,'EVIDENCE_SUBMITTED','t466-51-proof','6'),(select v from t466 where k='proof'),'replaying the evidence returns the first answer');
select is(pg_temp.step(1,51,'ACCEPTED','t466-51-accept','6'),(select v from t466 where k='ok'),'replaying the acceptance returns the first answer');
select is((select count(*)::int from public.contract_obligation_events where obligation_id=pg_temp.u(51)),3,'refusals and replays record nothing');

-- Parcours 52 : refus, nouvelle preuve, manquement, correction.
select lives_ok($$select pg_temp.step(2,52,'EVIDENCE_SUBMITTED','t466-52-proof','6')$$,'evidence may precede the due date');
select lives_ok($$select pg_temp.step(1,52,'REJECTED','t466-52-reject','6')$$,'the beneficiary rejects');
select pg_temp.refused(1,52,'ACCEPTED','a rejected delivery needs new evidence');
select lives_ok($$select pg_temp.step(2,52,'EVIDENCE_SUBMITTED','t466-52-proof2','7')$$,'the obligor submits again');
select throws_ok($$select pg_temp.step(1,52,'ACCEPTED','t466-52-old','6')$$,'PT409','CONTRACT_OBLIGATION_EVIDENCE_CHANGED','the replaced evidence cannot be accepted');
select lives_ok($$select pg_temp.step(1,52,'REJECTED','t466-52-reject2','7')$$,'the second delivery is rejected');
select lives_ok($$select pg_temp.step(1,52,'BREACHED','t466-52-breach','8')$$,'a rejected delivery may be a breach');
select pg_temp.refused(2,52,'EVIDENCE_SUBMITTED','a breach is answered by a cure');
select pg_temp.refused(1,52,'ACCEPTED','a breach is not accepted without a cure');
select pg_temp.refused(1,52,'BREACHED','a breach is recorded only once');
select lives_ok($$select pg_temp.step(2,52,'CURED','t466-52-cure','9')$$,'the obligor cures');
select throws_ok($$select pg_temp.step(1,52,'ACCEPTED','t466-52-precure','7')$$,'PT409','CONTRACT_OBLIGATION_EVIDENCE_CHANGED','the cure is the evidence now under review');
select lives_ok($$select pg_temp.step(1,52,'ACCEPTED','t466-52-accept','9')$$,'the beneficiary accepts the cure');

-- Parcours 53 et 54 : renonciation, directe ou après manquement.
select lives_ok($$select pg_temp.step(1,53,'WAIVED','t466-53-waive')$$,'the beneficiary waives an upcoming obligation');
select pg_temp.refused(2,53,'BECAME_DUE','a waived obligation never falls due');
select pg_temp.refused(2,53,'EVIDENCE_SUBMITTED','a waived obligation takes no evidence');
select pg_temp.refused(1,53,'BREACHED','a waived obligation cannot be breached');
select lives_ok($$select pg_temp.step(2,54,'BECAME_DUE','t466-54-due')$$,'the last obligation falls due');
select lives_ok($$select pg_temp.step(1,54,'BREACHED','t466-54-breach')$$,'a due obligation may be breached');
select lives_ok($$select pg_temp.step(1,54,'WAIVED','t466-54-waive')$$,'the beneficiary may still waive after a breach');
select pg_temp.refused(2,54,'CURED','nothing is left to cure after a waiver');

reset role;
-- Le verrou de l'obligation est tenu jusqu'à la fin de la transaction.
select ok(exists(
 select 1 from pg_locks l,(select hashtextextended('contract.obligation:'||pg_temp.u(51)::text,0) as key) k
 where l.locktype='advisory' and l.pid=pg_backend_pid() and l.objsubid=1 and l.granted
   and l.classid::bigint=((k.key>>32)&4294967295) and l.objid::bigint=(k.key&4294967295)
),'each obligation is written under its own lock');

select * from finish();
rollback;
