begin;
set local search_path=public,extensions,pg_temp;
select no_plan();
grant usage on schema extensions to authenticated;

-- Conditions et obligations d'un contrat : accord des deux parties, puis suite réservée au bon côté.
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('04630000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.h(c text) returns text language sql immutable as $$ select repeat(c,64) $$;
create function pg_temp.act(n integer) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.u(n),'role','authenticated','aal','aal2')::text,true)
$$;
create function pg_temp.terms() returns jsonb language sql immutable as $$
 select jsonb_build_object('effective_at','2027-01-01T00:00:00Z','renewal_mode','MANUAL','renewal_notice_days',30,
  'suspension_terms','{"notice_days":15}'::jsonb,'termination_terms','{"notice_days":30}'::jsonb,
  'document_priority','["CONTRACT","ANNEX"]'::jsonb,'clauses_version','T463-1','content_hash',repeat('1',64))
$$;
create function pg_temp.annexes() returns jsonb language sql immutable as $$
 select jsonb_build_array(jsonb_build_object('annex_key','SCOPE','version',1,'priority',1,'title_fr','Périmètre','title_ar','النطاق','document_hash',repeat('2',64)))
$$;
create function pg_temp.obligation(p_obligor integer,p_beneficiary integer) returns jsonb language sql immutable as $$
 select jsonb_build_array(jsonb_build_object('obligation_key','DELIVER_REPORT',
  'obligor_organization_id',('04630000-0000-4000-8000-'||lpad(p_obligor::text,12,'0')),
  'beneficiary_organization_id',('04630000-0000-4000-8000-'||lpad(p_beneficiary::text,12,'0')),
  'due_rule','{"days":30}'::jsonb,'acceptance_rule','{"review_days":10}'::jsonb,'notice_rule','{"channel":"PLATFORM"}'::jsonb,'content_hash',repeat('3',64)))
$$;
-- L'appel est écrit une fois : seuls l'obligation et la clé changent d'un cas à l'autre.
create function pg_temp.propose(p_obligations jsonb,p_key text) returns jsonb language sql as $$
 select public.record_contract_lifecycle_bundle_v41(pg_temp.u(41),pg_temp.terms(),pg_temp.annexes(),p_obligations,p_key)
$$;
create temp table t463(k text primary key,v jsonb);
grant all on t463 to authenticated;
create function pg_temp.decide(p_proposal text,p_decision text,p_key text,p_hash text default null) returns jsonb language sql as $$
 select public.decide_contract_lifecycle_bundle_v41((v->>'proposal_id')::uuid,coalesce(p_hash,v->>'content_hash'),p_decision,'Décision de test',p_key) from t463 where k=p_proposal
$$;

-- 1 client, 2 prestataire, 3 tiers, 4 commercial du prestataire, 5 habilité des deux côtés, 6 second administrateur du client.
insert into auth.users(id,email) select pg_temp.u(n),'u'||n||'-463@example.invalid' from generate_series(1,6) n;

set local session_replication_role=replica;
insert into public.organizations(id,legal_name,display_name,country_code,status,created_by) values
 (pg_temp.u(11),'TEST463 Client','TEST463 Client','MA','ACTIVE',pg_temp.u(1)),
 (pg_temp.u(12),'TEST463 Prestataire','TEST463 Prestataire','MA','ACTIVE',pg_temp.u(2)),
 (pg_temp.u(13),'TEST463 Tiers','TEST463 Tiers','MA','ACTIVE',pg_temp.u(3));
insert into public.organization_memberships(id,organization_id,user_id,status) values
 (pg_temp.u(21),pg_temp.u(11),pg_temp.u(1),'ACTIVE'),(pg_temp.u(22),pg_temp.u(12),pg_temp.u(2),'ACTIVE'),
 (pg_temp.u(23),pg_temp.u(13),pg_temp.u(3),'ACTIVE'),(pg_temp.u(24),pg_temp.u(12),pg_temp.u(4),'ACTIVE'),
 (pg_temp.u(25),pg_temp.u(11),pg_temp.u(5),'ACTIVE'),(pg_temp.u(26),pg_temp.u(12),pg_temp.u(5),'ACTIVE'),
 (pg_temp.u(27),pg_temp.u(11),pg_temp.u(6),'ACTIVE');
insert into public.organization_member_roles(membership_id,role_code,granted_by) values
 (pg_temp.u(21),'CLIENT_OWNER',pg_temp.u(1)),(pg_temp.u(22),'PROVIDER_OWNER',pg_temp.u(2)),
 (pg_temp.u(23),'CLIENT_OWNER',pg_temp.u(3)),(pg_temp.u(24),'PROVIDER_SALES',pg_temp.u(2)),
 (pg_temp.u(25),'CLIENT_OWNER',pg_temp.u(1)),(pg_temp.u(26),'PROVIDER_OWNER',pg_temp.u(2)),
 (pg_temp.u(27),'CLIENT_ADMIN',pg_temp.u(1));
insert into public.contracts(id,client_organization_id,provider_organization_id,created_by)
 values (pg_temp.u(40),pg_temp.u(11),pg_temp.u(12),pg_temp.u(1));
insert into public.contract_versions(id,contract_id,version,selected_quote_version_id,request_snapshot,quote_snapshot,clauses,price_minor,currency,commission_rule_snapshot,content_hash,change_reason,created_by)
 values (pg_temp.u(41),pg_temp.u(40),1,pg_temp.u(42),'{}','{}','{}',100000,'MAD','{}',pg_temp.h('4'),'Version de test',pg_temp.u(1));
set local session_replication_role=origin;

set local role authenticated;

select pg_temp.act(4);
select throws_ok($$select pg_temp.propose(pg_temp.obligation(12,11),'t463-sales-01')$$,'42501','CONTRACT_LIFECYCLE_CONFIG_DENIED','a provider salesperson cannot commit the organization');
select pg_temp.act(3);
select throws_ok($$select pg_temp.propose(pg_temp.obligation(12,11),'t463-other-01')$$,'42501','CONTRACT_LIFECYCLE_CONFIG_DENIED','an outsider cannot propose');
select pg_temp.act(5);
select throws_ok($$select pg_temp.propose(pg_temp.obligation(12,11),'t463-both-001')$$,'42501','CONTRACT_LIFECYCLE_CONFIG_DENIED','a person holding both sides cannot propose');

select pg_temp.act(1);
select throws_ok($$select pg_temp.propose(pg_temp.obligation(12,12),'t463-bad-self')$$,'22023','INVALID_CONTRACT_LIFECYCLE_BUNDLE','an obligation owed to oneself is refused at proposal');
select throws_ok($$select pg_temp.propose(pg_temp.obligation(13,11),'t463-bad-third')$$,'22023','CONTRACT_OBLIGATION_PARTY_INVALID','an outsider cannot be bound');
select lives_ok($$insert into t463 values('first',pg_temp.propose(pg_temp.obligation(12,11),'t463-propose-01'))$$,'the client proposes');
select is((select v->>'outcome' from t463 where k='first'),'CONTRACT_LIFECYCLE_BUNDLE_PROPOSED','the result says it is only a proposal');
select is((select count(*)::int from public.contract_lifecycle_terms where contract_id=pg_temp.u(40))+(select count(*)::int from public.contract_obligation_definitions where contract_id=pg_temp.u(40)),0,'nothing binds anyone before agreement');
select throws_ok($$select pg_temp.propose(pg_temp.obligation(12,11),'t463-propose-02')$$,'55000','CONTRACT_LIFECYCLE_PROPOSAL_PENDING','one open proposal at a time');
select throws_ok($$select pg_temp.decide('first','ACCEPT','t463-self-0001')$$,'42501','CONTRACT_LIFECYCLE_COUNTERPARTY_REQUIRED','the author cannot accept');
select pg_temp.act(6);
select throws_ok($$select pg_temp.decide('first','ACCEPT','t463-self-0002')$$,'42501','CONTRACT_LIFECYCLE_COUNTERPARTY_REQUIRED','a colleague of the author cannot accept');
select pg_temp.act(4);
select throws_ok($$select pg_temp.decide('first','ACCEPT','t463-sales-02')$$,'42501','CONTRACT_LIFECYCLE_DECISION_DENIED','a salesperson cannot accept');

select pg_temp.act(2);
select is((select count(*)::int from public.contract_lifecycle_proposals where contract_id=pg_temp.u(40)),1,'the other party reads the proposal');
select throws_ok($$select pg_temp.decide('first','ACCEPT','t463-hash-0001',pg_temp.h('9'))$$,'PT409','CONTRACT_LIFECYCLE_PROPOSAL_CHANGED','acceptance covers exactly the content read');
select throws_ok($$select pg_temp.decide('first','WITHDRAW','t463-with-0001')$$,'42501','CONTRACT_LIFECYCLE_COUNTERPARTY_REQUIRED','only the author withdraws');
select lives_ok($$select pg_temp.decide('first','REJECT','t463-reject-01')$$,'the other party rejects');
select throws_ok($$select pg_temp.decide('first','ACCEPT','t463-late-0001')$$,'55000','CONTRACT_LIFECYCLE_ALREADY_DECIDED','a decision is final');

select lives_ok($$insert into t463 values('counter',pg_temp.propose(pg_temp.obligation(12,11),'t463-propose-03'))$$,'the provider makes a counter-proposal');
select lives_ok($$select pg_temp.decide('counter','WITHDRAW','t463-with-0002')$$,'its author withdraws it');
select pg_temp.act(1);
select throws_ok($$select pg_temp.decide('counter','ACCEPT','t463-late-0002')$$,'55000','CONTRACT_LIFECYCLE_ALREADY_DECIDED','a withdrawn proposal cannot be accepted');

select pg_temp.act(2);
select lives_ok($$insert into t463 values('final',pg_temp.propose(pg_temp.obligation(12,11),'t463-propose-04'))$$,'the provider proposes again');
select pg_temp.act(1);
select lives_ok($$insert into t463 values('accepted',pg_temp.decide('final','ACCEPT','t463-accept-01'))$$,'the client accepts');
select is((select v->>'outcome'||' '||(v->>'annex_count')||' '||(v->>'obligation_count') from t463 where k='accepted'),'CONTRACT_LIFECYCLE_BUNDLE_ACCEPTED 1 1','terms, annex and obligation are recorded together');
select is(pg_temp.decide('final','ACCEPT','t463-accept-01'),(select v from t463 where k='accepted'),'replaying the acceptance records nothing more');
select is((select count(*)::int from public.contract_obligation_definitions where contract_id=pg_temp.u(40)),1,'exactly one obligation exists');
select throws_ok($$select pg_temp.propose(pg_temp.obligation(12,11),'t463-propose-05')$$,'55000','CONTRACT_LIFECYCLE_ALREADY_AGREED','an agreed version is not rewritten');

create function pg_temp.deliver(p_event text,p_key text) returns jsonb language sql as $$
 select public.record_contract_obligation_delivery_v41((select id from public.contract_obligation_definitions where contract_id=pg_temp.u(40)),p_event,pg_temp.h('5'),'Étape de test',p_key)
$$;
select throws_ok($$select pg_temp.deliver('EVIDENCE_SUBMITTED','t463-ev-client')$$,'42501','CONTRACT_OBLIGATION_SIDE_DENIED','the beneficiary does not prove delivery for the other side');
select pg_temp.act(2);
select lives_ok($$select pg_temp.deliver('EVIDENCE_SUBMITTED','t463-ev-provider')$$,'the obligor submits evidence');
select throws_ok($$select pg_temp.deliver('ACCEPTED','t463-ok-provider')$$,'42501','CONTRACT_OBLIGATION_SIDE_DENIED','the obligor cannot accept its own delivery');
select throws_ok($$select pg_temp.deliver('WAIVED','t463-waive-provider')$$,'42501','CONTRACT_OBLIGATION_SIDE_DENIED','the obligor cannot release itself');
select pg_temp.act(5);
select throws_ok($$select pg_temp.deliver('ACCEPTED','t463-ok-both')$$,'42501','CONTRACT_OBLIGATION_SIDE_DENIED','a person holding both sides decides nothing');
select pg_temp.act(3);
select throws_ok($$select pg_temp.deliver('ACCEPTED','t463-ok-other')$$,'42501',null,'an outsider decides nothing');
select is((select count(*)::int from public.contract_lifecycle_proposals),0,'an outsider reads no proposal');
select pg_temp.act(1);
select lives_ok($$select pg_temp.deliver('ACCEPTED','t463-ok-client')$$,'the beneficiary accepts the delivery');

select throws_ok($$update public.contract_lifecycle_proposals set content_hash=pg_temp.h('0')$$,'42501',null,'a proposal cannot be edited');
reset role;
select throws_ok($$delete from public.contract_lifecycle_proposal_decisions where contract_id=pg_temp.u(40)$$,'55000',null,'decisions are kept');
select is((select count(*)::int from public.event_outbox where aggregate_id=pg_temp.u(40)::text and event_type like 'ContractLifecycleBundle%'),6,'three proposals and three decisions emit events');

select * from finish();
rollback;
