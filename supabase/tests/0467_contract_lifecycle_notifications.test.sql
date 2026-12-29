begin;
set local search_path=public,extensions,pg_temp;
select no_plan();
grant usage on schema extensions to authenticated,service_role;

-- Les événements de conditions et d'obligations d'un contrat préviennent la bonne partie, une seule fois,
-- sans contenu contractuel. Les événements sont produits par les commandes réelles, puis consommés avec la
-- charge utile lue dans l'Outbox.
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('04670000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.h(c text) returns text language sql immutable as $$ select repeat(c,64) $$;
create function pg_temp.act(n integer) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.u(n),'role','authenticated','aal','aal2')::text,true)
$$;
create function pg_temp.worker() returns void language sql as $$ select set_config('request.jwt.claims','{"role":"service_role"}',true) $$;
create function pg_temp.propose(p_key text) returns jsonb language sql as $$
 select public.record_contract_lifecycle_bundle_v41(pg_temp.u(41),
  jsonb_build_object('effective_at','2027-01-01T00:00:00Z','renewal_mode','MANUAL','renewal_notice_days',30,
   'suspension_terms','{"notice_days":15}'::jsonb,'termination_terms','{"notice_days":30}'::jsonb,
   'document_priority','["CONTRACT","ANNEX"]'::jsonb,'clauses_version','SECRET-CLAUSES-467','content_hash',repeat('1',64)),
  jsonb_build_array(jsonb_build_object('annex_key','SCOPE','version',1,'priority',1,'title_fr','Annexe confidentielle 467','title_ar','ملحق سري 467','document_hash',repeat('2',64))),
  jsonb_build_array(jsonb_build_object('obligation_key','SECRET_DELIVERABLE_467',
   'obligor_organization_id',pg_temp.u(12),'beneficiary_organization_id',pg_temp.u(11),
   'due_rule','{"days":30}'::jsonb,'acceptance_rule','{"review_days":10}'::jsonb,'notice_rule','{"channel":"PLATFORM"}'::jsonb,'content_hash',repeat('3',64))),
  p_key)
$$;
create temp table t467(k text primary key,v jsonb);
grant all on t467 to authenticated,service_role;
create function pg_temp.decide(p_proposal text,p_decision text,p_key text) returns jsonb language sql as $$
 select public.decide_contract_lifecycle_bundle_v41((v->>'proposal_id')::uuid,v->>'content_hash',p_decision,'Motif confidentiel 467',p_key) from t467 where k=p_proposal
$$;
create function pg_temp.deliver(p_event text,p_key text) returns jsonb language sql as $$
 select public.record_contract_obligation_delivery_v41((select id from public.contract_obligation_definitions where contract_id=pg_temp.u(40)),p_event,pg_temp.h('5'),'Motif confidentiel 467',p_key)
$$;
-- Rejoue ce que fait le consommateur Outbox : même identifiant de source, même type, même corrélation.
create function pg_temp.consume(p_event_type text,p_source text) returns jsonb language sql as $$
 select public.enqueue_contract_conditions_notifications_v1((payload->>'proposal_id')::uuid,event_type,correlation_id)
 from public.event_outbox where event_type=p_event_type and payload->>'proposal_id'=(select v->>'proposal_id' from t467 where k=p_source)
$$;
create function pg_temp.consume_step(p_step text) returns jsonb language sql as $$
 select public.enqueue_contract_obligation_notifications_v1((payload->>'event_id')::bigint,correlation_id)
 from public.event_outbox where event_type='ContractObligationEventRecordedV1' and aggregate_id=(select id::text from public.contract_obligation_definitions where contract_id=pg_temp.u(40)) and payload->>'event_type'=p_step
$$;
-- « destinataire:modèle » de chaque message d'une source donnée, dans l'ordre des destinataires.
create function pg_temp.sent(p_source_id text,p_template_like text) returns text language sql as $$
 select coalesce(string_agg(right(n.recipient_user_id::text,2)::integer||':'||t.template_code,',' order by n.recipient_user_id,t.template_code),'')
 from public.notification_instances n join public.notification_template_versions t on t.id=n.template_version_id
 where n.source_aggregate_id=p_source_id and t.template_code like p_template_like
$$;
create function pg_temp.proposal(k text) returns text language sql as $$ select v->>'proposal_id' from t467 where t467.k=proposal.k $$;
create function pg_temp.step(p_step text) returns text language sql as $$
 select id::text from public.contract_obligation_events where contract_id=pg_temp.u(40) and event_type=p_step
$$;

-- 1 propriétaire client (ar), 2 propriétaire prestataire, 3 tiers, 4 commercial du prestataire,
-- 5 habilité des deux côtés, 6 administrateur client, 7 gestionnaire prestataire (ar), 8 gestionnaire non confirmé.
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
select pg_temp.u(n),'u'||n||'-467@example.invalid',case when n=8 then null else now() end,case when n in(1,7) then '{"locale":"ar"}'::jsonb else '{"locale":"fr"}'::jsonb end from generate_series(1,8) n;

set local session_replication_role=replica;
insert into public.organizations(id,legal_name,display_name,country_code,status,created_by) values
 (pg_temp.u(11),'TEST467 Client','TEST467 Client','MA','ACTIVE',pg_temp.u(1)),
 (pg_temp.u(12),'TEST467 Prestataire','TEST467 Prestataire','MA','ACTIVE',pg_temp.u(2)),
 (pg_temp.u(13),'TEST467 Tiers','TEST467 Tiers','MA','ACTIVE',pg_temp.u(3));
insert into public.organization_memberships(id,organization_id,user_id,status) values
 (pg_temp.u(21),pg_temp.u(11),pg_temp.u(1),'ACTIVE'),(pg_temp.u(22),pg_temp.u(12),pg_temp.u(2),'ACTIVE'),
 (pg_temp.u(23),pg_temp.u(13),pg_temp.u(3),'ACTIVE'),(pg_temp.u(24),pg_temp.u(12),pg_temp.u(4),'ACTIVE'),
 (pg_temp.u(25),pg_temp.u(11),pg_temp.u(5),'ACTIVE'),(pg_temp.u(26),pg_temp.u(12),pg_temp.u(5),'ACTIVE'),
 (pg_temp.u(27),pg_temp.u(11),pg_temp.u(6),'ACTIVE'),(pg_temp.u(28),pg_temp.u(12),pg_temp.u(7),'ACTIVE'),
 (pg_temp.u(29),pg_temp.u(12),pg_temp.u(8),'ACTIVE');
insert into public.organization_member_roles(membership_id,role_code,granted_by) values
 (pg_temp.u(21),'CLIENT_OWNER',pg_temp.u(1)),(pg_temp.u(22),'PROVIDER_OWNER',pg_temp.u(2)),
 (pg_temp.u(23),'CLIENT_OWNER',pg_temp.u(3)),(pg_temp.u(24),'PROVIDER_SALES',pg_temp.u(2)),
 (pg_temp.u(25),'CLIENT_OWNER',pg_temp.u(1)),(pg_temp.u(26),'PROVIDER_OWNER',pg_temp.u(2)),
 (pg_temp.u(27),'CLIENT_ADMIN',pg_temp.u(1)),(pg_temp.u(28),'PROVIDER_MANAGER',pg_temp.u(2)),
 (pg_temp.u(29),'PROVIDER_MANAGER',pg_temp.u(2));
insert into public.contracts(id,client_organization_id,provider_organization_id,created_by)
 values (pg_temp.u(40),pg_temp.u(11),pg_temp.u(12),pg_temp.u(1));
insert into public.contract_versions(id,contract_id,version,selected_quote_version_id,request_snapshot,quote_snapshot,clauses,price_minor,currency,commission_rule_snapshot,content_hash,change_reason,created_by)
 values (pg_temp.u(41),pg_temp.u(40),1,pg_temp.u(42),'{}','{}','{}',467467,'MAD','{}',pg_temp.h('4'),'Version de test',pg_temp.u(1));
set local session_replication_role=origin;

select ok(not has_function_privilege('authenticated','public.enqueue_contract_conditions_notifications_v1(uuid,text,uuid)','EXECUTE')
 and not has_function_privilege('anon','public.enqueue_contract_conditions_notifications_v1(uuid,text,uuid)','EXECUTE')
 and has_function_privilege('service_role','public.enqueue_contract_conditions_notifications_v1(uuid,text,uuid)','EXECUTE')
 and not has_function_privilege('authenticated','public.enqueue_contract_obligation_notifications_v1(bigint,uuid)','EXECUTE')
 and not has_function_privilege('anon','public.enqueue_contract_obligation_notifications_v1(bigint,uuid)','EXECUTE')
 and has_function_privilege('service_role','public.enqueue_contract_obligation_notifications_v1(bigint,uuid)','EXECUTE'),'only the service role can enqueue contract notifications');
select is((select count(*)::int from public.notification_template_versions where template_code like 'CONTRACT\_%' and status='ACTIVE' and category_code='MISSION' and not mandatory and locale in('fr-MA','ar-MA')),14,'seven notices exist in French and Arabic');

-- Proposition du client, puis refus, contre-proposition retirée, nouvelle proposition acceptée.
select pg_temp.act(1);
insert into t467 values('first',pg_temp.propose('t467-propose-01'));
select throws_ok(format($$select public.enqueue_contract_conditions_notifications_v1(%L,'ContractLifecycleBundleProposedV1')$$,pg_temp.proposal('first')),'42501','CONTRACT_NOTIFICATION_DENIED','a signed-in user cannot trigger a notice');

select pg_temp.worker();
select is(pg_temp.consume('ContractLifecycleBundleProposedV1','first'),'{"outcome":"NOTIFICATION_ENQUEUED","recipients":2}'::jsonb,'the proposal reaches the counterparty');
select is(pg_temp.sent(pg_temp.proposal('first'),'%'),'2:CONTRACT_CONDITIONS_PROPOSED,7:CONTRACT_CONDITIONS_PROPOSED','only the confirmed owner and manager of the other party, not sales, both-sides or unconfirmed accounts');
select is(pg_temp.consume('ContractLifecycleBundleProposedV1','first'),'{"outcome":"NOTIFICATION_ENQUEUED","recipients":2}'::jsonb,'a replayed event answers the same way');
select is((select count(*)::int from public.notification_instances where source_aggregate_id=pg_temp.proposal('first')),2,'a replayed event sends nothing twice');
select is((select count(*)::int from public.notification_deliveries d join public.notification_instances n on n.id=d.notification_id where n.source_aggregate_id=pg_temp.proposal('first')),4,'one in-app and one email delivery per recipient');
select is((select locale||' '||cta_path from public.notification_instances where recipient_user_id=pg_temp.u(2) and source_aggregate_id=pg_temp.proposal('first')),
 'fr-MA /fr/sous-traitant/contrats/'||pg_temp.u(40)||'/conditions?organizationId='||pg_temp.u(12),'the French notice links to the provider conditions page');
select is((select locale||' '||cta_path from public.notification_instances where recipient_user_id=pg_temp.u(7) and source_aggregate_id=pg_temp.proposal('first')),
 'ar-MA /ar/sous-traitant/contrats/'||pg_temp.u(40)||'/conditions?organizationId='||pg_temp.u(12),'the Arabic notice links to the Arabic page');

select pg_temp.act(2);
select pg_temp.decide('first','REJECT','t467-reject-01');
select pg_temp.worker();
select is(pg_temp.consume('ContractLifecycleBundleProposedV1','first'),'{"outcome":"NOTIFICATION_SKIPPED_ALREADY_DECIDED"}'::jsonb,'an answered proposal no longer asks for an answer');
select pg_temp.consume('ContractLifecycleBundleRejectedV1','first');
select pg_temp.consume('ContractLifecycleBundleRejectedV1','first');
select is(pg_temp.sent(pg_temp.proposal('first'),'%REJECTED'),'1:CONTRACT_CONDITIONS_REJECTED,6:CONTRACT_CONDITIONS_REJECTED','the refusal reaches the author''s organization once');
select is((select cta_path from public.notification_instances where recipient_user_id=pg_temp.u(1) and source_aggregate_id=pg_temp.proposal('first') and event_type='ContractLifecycleBundleRejectedV1'),
 '/ar/client/contrats/'||pg_temp.u(40)||'/conditions?organizationId='||pg_temp.u(11),'the client link opens the client conditions page');
select throws_ok(format($$select public.enqueue_contract_conditions_notifications_v1(%L,'ContractLifecycleBundleAcceptedV1')$$,pg_temp.proposal('first')),'55000','CONTRACT_NOTIFICATION_STATE_INVALID','no acceptance notice for a refused proposal');

select pg_temp.act(2);
insert into t467 values('counter',pg_temp.propose('t467-propose-02'));
select pg_temp.decide('counter','WITHDRAW','t467-with-0001');
select pg_temp.worker();
select pg_temp.consume('ContractLifecycleBundleWithdrawnV1','counter');
select pg_temp.consume('ContractLifecycleBundleWithdrawnV1','counter');
select is(pg_temp.sent(pg_temp.proposal('counter'),'%'),'1:CONTRACT_CONDITIONS_WITHDRAWN,6:CONTRACT_CONDITIONS_WITHDRAWN','a withdrawal reaches the party that had to answer, once, and not its author');

select pg_temp.act(2);
insert into t467 values('final',pg_temp.propose('t467-propose-03'));
select pg_temp.act(1);
select pg_temp.decide('final','ACCEPT','t467-accept-01');
select pg_temp.worker();
select pg_temp.consume('ContractLifecycleBundleAcceptedV1','final');
select pg_temp.consume('ContractLifecycleBundleAcceptedV1','final');
select is(pg_temp.sent(pg_temp.proposal('final'),'%'),'2:CONTRACT_CONDITIONS_ACCEPTED,7:CONTRACT_CONDITIONS_ACCEPTED','the acceptance reaches the proposer once');

-- Suivi de l'obligation : le prestataire doit, le client vérifie.
select pg_temp.act(2);
select pg_temp.deliver('BECAME_DUE','t467-step-due-1');
select pg_temp.deliver('EVIDENCE_SUBMITTED','t467-step-ev-01');
select pg_temp.act(1);
select pg_temp.deliver('REJECTED','t467-step-no-01');
select pg_temp.deliver('BREACHED','t467-step-br-01');
select pg_temp.act(2);
select pg_temp.deliver('CURED','t467-step-fix-1');
select pg_temp.act(1);
select pg_temp.deliver('ACCEPTED','t467-step-ok-01');

select pg_temp.worker();
select pg_temp.consume_step(s) from unnest(array['BECAME_DUE','EVIDENCE_SUBMITTED','REJECTED','BREACHED','CURED','ACCEPTED']) s;
select pg_temp.consume_step(s) from unnest(array['BECAME_DUE','EVIDENCE_SUBMITTED','REJECTED','BREACHED','CURED','ACCEPTED']) s;
select is(pg_temp.sent(pg_temp.step('BECAME_DUE'),'%'),'7:CONTRACT_OBLIGATION_ACTION_AWAITED','a due obligation calls on the obligor, without its own author');
select is(pg_temp.sent(pg_temp.step('EVIDENCE_SUBMITTED'),'%'),'1:CONTRACT_OBLIGATION_REVIEW_AWAITED,6:CONTRACT_OBLIGATION_REVIEW_AWAITED','evidence calls on the beneficiary');
select is(pg_temp.sent(pg_temp.step('REJECTED'),'%'),'2:CONTRACT_OBLIGATION_ACTION_AWAITED,7:CONTRACT_OBLIGATION_ACTION_AWAITED','a refusal calls on the obligor');
select is(pg_temp.sent(pg_temp.step('BREACHED'),'%'),'2:CONTRACT_OBLIGATION_ACTION_AWAITED,7:CONTRACT_OBLIGATION_ACTION_AWAITED','a breach calls on the obligor');
select is(pg_temp.sent(pg_temp.step('CURED'),'%'),'1:CONTRACT_OBLIGATION_REVIEW_AWAITED,6:CONTRACT_OBLIGATION_REVIEW_AWAITED','a correction calls on the beneficiary');
select is(pg_temp.sent(pg_temp.step('ACCEPTED'),'%'),'2:CONTRACT_OBLIGATION_UPDATED,7:CONTRACT_OBLIGATION_UPDATED','an acceptance is reported to the obligor');
select is((select count(*)::int from public.notification_instances where source_aggregate_type='contract_obligation_event' and source_aggregate_id in(select id::text from public.contract_obligation_events where contract_id=pg_temp.u(40))),11,'each step is sent once per recipient even when replayed');

-- Aucun contenu contractuel : ni clause, ni annexe, ni obligation, ni motif, ni preuve, ni montant.
select is((select count(*)::int from public.notification_instances n
  where n.recipient_user_id::text like '04670000-%'
   and (n.subject||' '||n.body||' '||coalesce(n.cta_path,'')||' '||n.variables_snapshot::text)~('SECRET|467467|4 ?674|confidentiel|سري|Motif|'||pg_temp.h('5'))),0,'no contract content in any message');
select is((select count(*)::int from public.notification_instances n cross join lateral jsonb_object_keys(n.variables_snapshot) k
  where n.recipient_user_id::text like '04670000-%' and k not in('space','contract_id','organization_id')),0,'messages carry identifiers only');
select is((select count(*)::int from public.notification_instances where recipient_user_id in(pg_temp.u(3),pg_temp.u(4),pg_temp.u(5),pg_temp.u(8))),0,'outsiders, sales, both-sides and unconfirmed accounts receive nothing');

select throws_ok($$select public.enqueue_contract_conditions_notifications_v1(pg_temp.u(99),'ContractLifecycleBundleProposedV1')$$,'P0002','CONTRACT_NOTIFICATION_SOURCE_NOT_FOUND','an unknown proposal is refused');
select throws_ok($$select public.enqueue_contract_conditions_notifications_v1(pg_temp.u(99),'OtherEventV1')$$,'22023','CONTRACT_NOTIFICATION_EVENT_INVALID','an unknown event is refused');
select throws_ok($$select public.enqueue_contract_obligation_notifications_v1(-1)$$,'P0002','CONTRACT_NOTIFICATION_SOURCE_NOT_FOUND','an unknown step is refused');

select * from finish();
rollback;
