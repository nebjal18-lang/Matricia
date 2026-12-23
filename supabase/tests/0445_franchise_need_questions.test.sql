begin;
set local search_path=public,private,extensions;
grant usage on schema extensions to authenticated,service_role;
select plan(29);

-- Identités et prérequis de TEST ; tout est annulé en fin de test.
-- 1 gérant franchise A, 2 visiteur franchise A (lecture seule), 3 gérant franchise B, 4 admin Matricia, 5 client rattaché à A, 6 client sans franchise.
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,created_at,updated_at)
select ('f4450000-0000-4000-8000-00000000000'||n)::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','need-q-'||n||'@example.invalid',now(),now(),now()
from generate_series(1,6) n;
insert into public.organizations(id,legal_name,display_name,status,created_by) values
('f4451000-0000-4000-8000-000000000001','Franchise A TEST','Franchise A TEST','ACTIVE','f4450000-0000-4000-8000-000000000001'),
('f4451000-0000-4000-8000-000000000002','Franchise B TEST','Franchise B TEST','ACTIVE','f4450000-0000-4000-8000-000000000003'),
('f4451000-0000-4000-8000-000000000003','Client A TEST','Client A TEST','ACTIVE','f4450000-0000-4000-8000-000000000005'),
('f4451000-0000-4000-8000-000000000004','Client libre TEST','Client libre TEST','ACTIVE','f4450000-0000-4000-8000-000000000006');
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by) values
('f4452000-0000-4000-8000-000000000001','NEED_Q_TEST_A','need-q-test-a','f4451000-0000-4000-8000-000000000001','DRAFT','f4450000-0000-4000-8000-000000000001'),
('f4452000-0000-4000-8000-000000000002','NEED_Q_TEST_B','need-q-test-b','f4451000-0000-4000-8000-000000000002','DRAFT','f4450000-0000-4000-8000-000000000003');
insert into public.franchises(id,library_id,operator_organization_id,franchise_type,operator_code,territory_code,status,created_by) values
('f4453000-0000-4000-8000-000000000001','f4452000-0000-4000-8000-000000000001','f4451000-0000-4000-8000-000000000001','STANDARD','FRANCHISEE','NEED_Q_A','ACTIVE','f4450000-0000-4000-8000-000000000001'),
('f4453000-0000-4000-8000-000000000002','f4452000-0000-4000-8000-000000000002','f4451000-0000-4000-8000-000000000002','STANDARD','FRANCHISEE','NEED_Q_B','ACTIVE','f4450000-0000-4000-8000-000000000003');
insert into public.franchise_territory_versions(id,franchise_id,version,territory_code,name_fr,name_ar,scope_snapshot,effective_from,content_hash,created_by) values
('f4454000-0000-4000-8000-000000000001','f4453000-0000-4000-8000-000000000001',1,'NEED_Q_A','Territoire A','نطاق أ','{}',now()-interval '1 day',repeat('1',64),'f4450000-0000-4000-8000-000000000001'),
('f4454000-0000-4000-8000-000000000002','f4453000-0000-4000-8000-000000000002',1,'NEED_Q_B','Territoire B','نطاق ب','{}',now()-interval '1 day',repeat('2',64),'f4450000-0000-4000-8000-000000000003');
insert into public.franchise_economic_rule_versions(id,franchise_type,version,entry_fee_minor,currency,franchisee_share_bps,neoxa_share_bps,matricia_share_bps,distribution_basis,effective_from,status) values
('f4457000-0000-4000-8000-000000000001','STANDARD',4450,100000,'MAD',5000,2500,2500,'DISTRIBUTABLE_PROFIT',current_date-1,'ACTIVE');
insert into public.franchise_mandate_versions(id,franchise_id,territory_version_id,economic_rule_version_id,version,mandate_status,rights_snapshot,obligations_snapshot,contract_snapshot,entry_fee_minor,entry_fee_mode,entry_fee_term_months,franchisee_share_bps,neoxa_share_bps,matricia_share_bps,distribution_basis,effective_from,content_hash,created_by) values
('f4455000-0000-4000-8000-000000000001','f4453000-0000-4000-8000-000000000001','f4454000-0000-4000-8000-000000000001','f4457000-0000-4000-8000-000000000001',1,'ACTIVE','{}','{}','{"mode":"TEST_ONLY"}',100000,'UPFRONT',0,5000,2500,2500,'DISTRIBUTABLE_PROFIT',now()-interval '1 day',repeat('a',64),'f4450000-0000-4000-8000-000000000001'),
('f4455000-0000-4000-8000-000000000002','f4453000-0000-4000-8000-000000000002','f4454000-0000-4000-8000-000000000002','f4457000-0000-4000-8000-000000000001',1,'ACTIVE','{}','{}','{"mode":"TEST_ONLY"}',100000,'UPFRONT',0,5000,2500,2500,'DISTRIBUTABLE_PROFIT',now()-interval '1 day',repeat('b',64),'f4450000-0000-4000-8000-000000000003');
update public.franchises set current_mandate_version_id=case when id='f4453000-0000-4000-8000-000000000001' then 'f4455000-0000-4000-8000-000000000001'::uuid else 'f4455000-0000-4000-8000-000000000002'::uuid end where id in ('f4453000-0000-4000-8000-000000000001','f4453000-0000-4000-8000-000000000002');
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at) values
('f4456000-0000-4000-8000-000000000001','f4451000-0000-4000-8000-000000000001','f4450000-0000-4000-8000-000000000001','ACTIVE',now()),
('f4456000-0000-4000-8000-000000000002','f4451000-0000-4000-8000-000000000001','f4450000-0000-4000-8000-000000000002','ACTIVE',now()),
('f4456000-0000-4000-8000-000000000003','f4451000-0000-4000-8000-000000000002','f4450000-0000-4000-8000-000000000003','ACTIVE',now()),
('f4456000-0000-4000-8000-000000000005','f4451000-0000-4000-8000-000000000003','f4450000-0000-4000-8000-000000000005','ACTIVE',now()),
('f4456000-0000-4000-8000-000000000006','f4451000-0000-4000-8000-000000000004','f4450000-0000-4000-8000-000000000006','ACTIVE',now());
insert into public.organization_member_roles(membership_id,role_code,franchise_id) values
('f4456000-0000-4000-8000-000000000001','FRANCHISE_MANAGER','f4453000-0000-4000-8000-000000000001'),
('f4456000-0000-4000-8000-000000000002','FRANCHISE_VIEWER','f4453000-0000-4000-8000-000000000001'),
('f4456000-0000-4000-8000-000000000003','FRANCHISE_MANAGER','f4453000-0000-4000-8000-000000000002'),
('f4456000-0000-4000-8000-000000000005','CLIENT_OWNER',null),
('f4456000-0000-4000-8000-000000000006','CLIENT_OWNER',null);
insert into public.platform_user_roles(user_id,role_code) values('f4450000-0000-4000-8000-000000000004','MATRICIA_ADMIN');

-- Services publiés : deux dans une bibliothèque du catalogue commun (QHSE), un dans la bibliothèque propre du franchisé B (les contraintes de clé étrangère sont inutiles ici : mode réplica, comme les autres tests de fixtures).
set local session_replication_role=replica;
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by) values
('f4452000-0000-4000-8000-000000000003','QHSE','need-q-qhse','f4451000-0000-4000-8000-000000000001','DRAFT','f4450000-0000-4000-8000-000000000001') on conflict do nothing;
insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,status,current_published_version_id,created_by) values
('f4458000-0000-4000-8000-000000000001',(select id from public.catalog_libraries where code='QHSE'),'f4459000-0000-4000-8000-000000000001','NEEDQ_COMPTA','needq-compta','PUBLISHED','f445a000-0000-4000-8000-000000000001','f4450000-0000-4000-8000-000000000001'),
('f4458000-0000-4000-8000-000000000002',(select id from public.catalog_libraries where code='QHSE'),'f4459000-0000-4000-8000-000000000001','NEEDQ_RECOUVREMENT','needq-recouvrement','PUBLISHED','f445a000-0000-4000-8000-000000000002','f4450000-0000-4000-8000-000000000001'),
('f4458000-0000-4000-8000-000000000003','f4452000-0000-4000-8000-000000000002','f4459000-0000-4000-8000-000000000002','NEEDQ_AUTRE_BIBLIOTHEQUE','needq-autre','PUBLISHED','f445a000-0000-4000-8000-000000000003','f4450000-0000-4000-8000-000000000003');
insert into public.franchise_network_referrals(invitation_id,source_franchise_id,prospect_id,target_organization_id,prospect_type,accepted_by) values
('f445c000-0000-4000-8000-000000000001','f4453000-0000-4000-8000-000000000001','f445b000-0000-4000-8000-000000000001','f4451000-0000-4000-8000-000000000003','CLIENT','f4450000-0000-4000-8000-000000000005');
set local session_replication_role=origin;

create function pg_temp.act_as(p_user text,p_aal text default 'aal2') returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal',p_aal)::text,true);
$$;
create function pg_temp.propose(p_franchise text,p_key text,p_options jsonb,p_retired boolean,p_idem text) returns jsonb language sql as $$
 select public.propose_franchise_need_question_v1(p_franchise::uuid,p_key,'finance','Vos clients paient-ils en retard ?','هل يتأخر عملاؤك في الدفع؟',p_options,p_retired,'Question observée chez nos clients du territoire',p_idem)
$$;
create function pg_temp.good_options() returns jsonb language sql as $$
 select '[{"fr":"Mes clients paient en retard","ar":"عملائي يتأخرون في الدفع","service_code":"NEEDQ_RECOUVREMENT"},{"fr":"Ma comptabilité est en retard","ar":"محاسبتي متأخرة","service_code":"NEEDQ_COMPTA"}]'::jsonb
$$;
create function pg_temp.key(n integer) returns text language sql immutable as $$ select encode(extensions.digest('need-q-'||n,'sha256'),'hex') $$;

-- 1. Droits de proposition.
select pg_temp.act_as('f4450000-0000-4000-8000-000000000002');
select throws_ok($$select pg_temp.propose('f4453000-0000-4000-8000-000000000001','retards',pg_temp.good_options(),false,pg_temp.key(1))$$,'42501','FRANCHISE_NEED_QUESTION_DENIED','un visiteur du franchisé ne propose pas');
select pg_temp.act_as('f4450000-0000-4000-8000-000000000003');
select throws_ok($$select pg_temp.propose('f4453000-0000-4000-8000-000000000001','retards',pg_temp.good_options(),false,pg_temp.key(1))$$,'42501','FRANCHISE_NEED_QUESTION_DENIED','le gérant d''un autre franchisé ne propose pas');
select pg_temp.act_as('f4450000-0000-4000-8000-000000000001','aal1');
select throws_ok($$select pg_temp.propose('f4453000-0000-4000-8000-000000000001','retards',pg_temp.good_options(),false,pg_temp.key(1))$$,'42501','FRANCHISE_NEED_QUESTION_MFA_REQUIRED','la double authentification est exigée');

-- 2. Contenu refusé.
select pg_temp.act_as('f4450000-0000-4000-8000-000000000001');
select throws_ok($$select pg_temp.propose('f4453000-0000-4000-8000-000000000001','retards','[{"fr":"Une seule situation","ar":"حالة واحدة","service_code":"NEEDQ_COMPTA"}]'::jsonb,false,pg_temp.key(2))$$,'22023','INVALID_FRANCHISE_NEED_QUESTION','deux situations au moins');
select throws_ok($$select pg_temp.propose('f4453000-0000-4000-8000-000000000001','retards','[{"fr":"Situation A","ar":"حالة أ","service_code":"NEEDQ_COMPTA"},{"fr":"Situation B","ar":"حالة ب","service_code":"NEEDQ_AUTRE_BIBLIOTHEQUE"}]'::jsonb,false,pg_temp.key(3))$$,'22023','INVALID_FRANCHISE_NEED_QUESTION','un service hors du catalogue commun est refusé');
select throws_ok($$select pg_temp.propose('f4453000-0000-4000-8000-000000000001','retards','[{"fr":"Situation A","ar":"حالة أ","service_code":"NEEDQ_COMPTA"},{"fr":"Situation B","ar":"حالة ب","service_code":"NEEDQ_COMPTA"}]'::jsonb,false,pg_temp.key(4))$$,'22023','INVALID_FRANCHISE_NEED_QUESTION','deux situations ne visent pas le même service');

-- 3. Proposition, rejeu, proposition en attente.
select is(pg_temp.propose('f4453000-0000-4000-8000-000000000001','retards',pg_temp.good_options(),false,pg_temp.key(5))->>'version','1','le gérant propose la version 1');
select is((pg_temp.propose('f4453000-0000-4000-8000-000000000001','retards',pg_temp.good_options(),false,pg_temp.key(5))->>'replayed')::boolean,true,'la même clé rejoue la proposition');
select throws_ok($$select pg_temp.propose('f4453000-0000-4000-8000-000000000001','retards',pg_temp.good_options(),false,pg_temp.key(6))$$,'55000','FRANCHISE_NEED_QUESTION_PENDING_EXISTS','une seule proposition en attente par question');
select is(public.get_franchise_need_questions_v1('f4453000-0000-4000-8000-000000000001'),'[]'::jsonb,'une proposition non décidée n''est pas publiée');

-- 4. Décision : droits, quatre yeux, rejeu, décision unique.
select pg_temp.act_as('f4450000-0000-4000-8000-000000000001');
select throws_ok($$select public.decide_franchise_need_question_v1((select id from public.franchise_need_question_versions where question_key='retards' and version=1),'APPROVED','Le franchisé ne décide pas seul',pg_temp.key(7))$$,'42501','FRANCHISE_NEED_QUESTION_DENIED','le franchisé ne décide pas');
insert into public.platform_user_roles(user_id,role_code) values('f4450000-0000-4000-8000-000000000001','LIBRARY_MANAGER');
select throws_ok($$select public.decide_franchise_need_question_v1((select id from public.franchise_need_question_versions where question_key='retards' and version=1),'APPROVED','Je valide ma propre proposition',pg_temp.key(8))$$,'42501','FRANCHISE_NEED_QUESTION_SELF_APPROVAL_DENIED','le proposant ne valide pas sa propre proposition, même avec un rôle Matricia');
select pg_temp.act_as('f4450000-0000-4000-8000-000000000004','aal1');
select throws_ok($$select public.decide_franchise_need_question_v1((select id from public.franchise_need_question_versions where question_key='retards' and version=1),'APPROVED','Question utile et bien formulée',pg_temp.key(9))$$,'42501','FRANCHISE_NEED_QUESTION_DENIED','la double authentification est exigée pour décider');
select pg_temp.act_as('f4450000-0000-4000-8000-000000000004');
select is(public.decide_franchise_need_question_v1((select id from public.franchise_need_question_versions where question_key='retards' and version=1),'APPROVED','Question utile et bien formulée',pg_temp.key(9))->>'decision','APPROVED','l''administrateur approuve');
select is((public.decide_franchise_need_question_v1((select id from public.franchise_need_question_versions where question_key='retards' and version=1),'APPROVED','Question utile et bien formulée',pg_temp.key(9))->>'replayed')::boolean,true,'rejouer la décision renvoie le même résultat');
select throws_ok($$select public.decide_franchise_need_question_v1((select id from public.franchise_need_question_versions where question_key='retards' and version=1),'REJECTED','Changement d''avis tardif',pg_temp.key(10))$$,'55000','FRANCHISE_NEED_QUESTION_ALREADY_DECIDED','une seule décision par version');

-- 5. Lecture publique : seule la version approuvée est servie, et seulement pour son franchisé.
select is(jsonb_array_length(public.get_franchise_need_questions_v1('f4453000-0000-4000-8000-000000000001')),1,'la question approuvée est servie au franchisé A');
select is(public.get_franchise_need_questions_v1('f4453000-0000-4000-8000-000000000002'),'[]'::jsonb,'le franchisé B ne reçoit pas les questions de A');
select is((select count(*)::integer from jsonb_array_elements(public.get_prediagnostic_rules_for_franchise_v1('f4453000-0000-4000-8000-000000000001')->'rules'->'domains') d, jsonb_array_elements(d->'questions') q where q->>'id' ~ '^F[A-P]{5}-S1$'),1,'les règles du franchisé A contiennent sa question');
select is((select count(*)::integer from jsonb_array_elements(public.get_prediagnostic_rules_for_franchise_v1('f4453000-0000-4000-8000-000000000002')->'rules'->'domains') d, jsonb_array_elements(d->'questions') q where q->>'id' like 'F%'),0,'les règles du franchisé B restent communes');
select is((select q->>'scored' from jsonb_array_elements(public.get_prediagnostic_rules_for_franchise_v1('f4453000-0000-4000-8000-000000000001')->'rules'->'domains') d, jsonb_array_elements(d->'questions') q where q->>'id' ~ '^F[A-P]{5}-S1$'),'false','une question de franchisé ne compte pas dans la note commune');
select is((select d->'orders'->'DEFAULT'->>0 from jsonb_array_elements(public.get_prediagnostic_rules_for_franchise_v1('f4453000-0000-4000-8000-000000000001')->'rules'->'domains') d where d->>'id'='finance'),(select q->>'id' from jsonb_array_elements(public.get_prediagnostic_rules_for_franchise_v1('f4453000-0000-4000-8000-000000000001')->'rules'->'domains') d, jsonb_array_elements(d->'questions') q where q->>'id' ~ '^F[A-P]{5}-S1$'),'la question du franchisé est posée en premier');

-- 6. Retrait : une nouvelle version retire la question une fois approuvée.
select pg_temp.act_as('f4450000-0000-4000-8000-000000000001');
select is(pg_temp.propose('f4453000-0000-4000-8000-000000000001','retards','[]'::jsonb,true,pg_temp.key(11))->>'version','2','le franchisé propose le retrait de la question');
select pg_temp.act_as('f4450000-0000-4000-8000-000000000004');
do $$ begin perform public.decide_franchise_need_question_v1((select id from public.franchise_need_question_versions where question_key='retards' and version=2),'APPROVED','Question remplacée par une autre',pg_temp.key(12)); end $$;
select is(public.get_franchise_need_questions_v1('f4453000-0000-4000-8000-000000000001'),'[]'::jsonb,'une question retirée n''est plus servie');

-- 7. Rattachement du client, immutabilité, audit et Outbox.
select pg_temp.act_as('f4450000-0000-4000-8000-000000000005');
select is(public.my_prediagnostic_franchise_v1(),'f4453000-0000-4000-8000-000000000001'::uuid,'le client invité par A est rattaché à A');
select pg_temp.act_as('f4450000-0000-4000-8000-000000000006');
select is(public.my_prediagnostic_franchise_v1(),null::uuid,'un client sans franchise n''est rattaché à aucun');
select throws_ok($$update public.franchise_need_question_versions set question_fr='Modification interdite de la question' where question_key='retards'$$,'55000','IMMUTABLE_FRANCHISE_NEED_QUESTION_RECORD','une version est immuable');
select is((select count(*)::integer from public.audit_events where action like 'franchise.need_question.%' and metadata->>'franchise_id'='f4453000-0000-4000-8000-000000000001'),4,'deux propositions et deux décisions sont auditées');
select is((select count(*)::integer from public.event_outbox where event_type in ('FranchiseNeedQuestionProposedV1','FranchiseNeedQuestionDecidedV1') and payload->>'franchise_id'='f4453000-0000-4000-8000-000000000001'),4,'les quatre événements passent par l''Outbox');

select * from finish();
rollback;
