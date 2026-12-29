begin;
set local search_path=public,extensions,pg_temp;
select no_plan();
grant usage on schema extensions to authenticated;

-- Classement fiscal d'une bibliothèque : taux validé, proposition groupée, approbation par une autre personne.
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('04640000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.act(n integer) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.u(n),'role','authenticated','aal','aal2')::text,true)
$$;
create temp table t464(k text primary key,v jsonb);
grant all on t464 to authenticated;

update private.admin_execution_environment_v1 set environment='DEVELOPMENT',configuration_reference='transactional-fixture-0464',configured_at=clock_timestamp() where singleton;
insert into auth.users(id,email) values (pg_temp.u(1),'a464@example.invalid'),(pg_temp.u(2),'b464@example.invalid'),(pg_temp.u(3),'c464@example.invalid');
insert into public.platform_user_roles(user_id,role_code) values (pg_temp.u(1),'SUPER_ADMIN'),(pg_temp.u(2),'FINANCE_MANAGER');

insert into t464 select 'rule',jsonb_build_object('id',id) from public.tax_rule_versions where category_code='ACCOUNTING_ADVISORY_SERVICE' and version=1;

set local session_replication_role=replica;
insert into public.organizations(id,legal_name,display_name,status,created_by) values (pg_temp.u(10),'TEST464','TEST464','ACTIVE',pg_temp.u(1));
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,current_published_version_id,created_by)
 values (pg_temp.u(30),'T464LIB','t464lib',pg_temp.u(10),'PUBLISHED',pg_temp.u(31),pg_temp.u(1));
insert into public.catalog_library_versions(id,library_id,version,status,name_fr,name_ar,description_fr,description_ar,icon_key,sort_order,change_reason,content_hash,created_by,published_at,code,slug)
 values (pg_temp.u(31),pg_temp.u(30),1,'PUBLISHED','Bibliothèque 464','مكتبة 464','Description de test','وصف تجريبي','test',999,'Version de test',repeat('1',64),pg_temp.u(1),now(),'T464LIB','t464lib');
insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,status,current_published_version_id,created_by)
 select pg_temp.u(40+n),pg_temp.u(30),pg_temp.u(32),'T464_S'||n,'t464-s'||n,'PUBLISHED',pg_temp.u(50+n),pg_temp.u(1) from generate_series(1,2) n;
insert into public.catalog_service_versions(id,service_id,library_id,version,status,name_fr,name_ar,short_description_fr,short_description_ar,long_description_fr,long_description_ar,service_type,unit_label_fr,unit_label_ar,sort_order,change_reason,content_hash,created_by,published_at,primary_subcategory_id,code,slug)
 select pg_temp.u(50+n),pg_temp.u(40+n),pg_temp.u(30),1,'PUBLISHED','Service '||n,'خدمة '||n,'Court','قصير','Long','طويل','SERVICE','Unité','وحدة',n,'Version de test',repeat(n::text,64),pg_temp.u(1),now(),pg_temp.u(32),'T464_S'||n,'t464-s'||n from generate_series(1,2) n;
set local session_replication_role=origin;

set local role authenticated;
select pg_temp.act(3);
select throws_ok($$select public.get_library_service_tax_batch_v1(null)$$,'42501','SERVICE_TAX_FINANCE_AAL2_REQUIRED','only finance reads the batch');
select throws_ok($$select public.propose_library_service_tax_category_v1(pg_temp.u(30),'ACCOUNTING_ADVISORY_SERVICE',current_date,true,'Classement de test 464',pg_temp.u(90))$$,'42501','SERVICE_TAX_FINANCE_AAL2_REQUIRED','only finance proposes');

select pg_temp.act(1);
select is((public.get_library_service_tax_batch_v1(pg_temp.u(30))->>'unclassified')::int,2,'both services wait for a category');
select lives_ok($$insert into t464 values('proposed',public.propose_library_service_tax_category_v1(pg_temp.u(30),'ACCOUNTING_ADVISORY_SERVICE',current_date,true,'Classement de test 464',pg_temp.u(90)))$$,'the whole library is proposed at once');
select is((select (v->>'proposed')::int from t464 where k='proposed'),2,'one proposal per service');
select is((public.propose_library_service_tax_category_v1(pg_temp.u(30),'ACCOUNTING_ADVISORY_SERVICE',current_date,true,'Classement de test 464',pg_temp.u(91))->>'proposed')::int,0,'a pending service is not proposed twice');
insert into t464 values('author_view',public.get_library_service_tax_batch_v1(pg_temp.u(30)));
select throws_ok($$select public.decide_library_service_tax_category_v1(pg_temp.u(30),(select v->>'digest' from t464 where k='author_view'),true,'TEST/0464/ALL','Approbation de test 464')$$,'42501','FOUR_EYES_REQUIRED','the author cannot approve');

select pg_temp.act(2);
insert into t464 values('reviewer_view',public.get_library_service_tax_batch_v1(pg_temp.u(30)));
select is((select jsonb_array_length(v->'pending') from t464 where k='reviewer_view'),2,'the second person sees the whole list');
select throws_ok($$select public.decide_library_service_tax_category_v1(pg_temp.u(30),repeat('0',64),true,'TEST/0464/ALL','Approbation de test 464')$$,'PT409','SERVICE_TAX_PROPOSAL_CHANGED','approval covers exactly the list shown');
-- Sans taux validé par l'expert-comptable, rien ne se publie.
select throws_ok($$select public.decide_library_service_tax_category_v1(pg_temp.u(30),(select v->>'digest' from t464 where k='reviewer_view'),true,'TEST/0464/ALL','Approbation de test 464')$$,null,null,'a draft rate blocks publication');
reset role;
select is((select count(*)::int from public.service_tax_category_mappings where service_id in(pg_temp.u(41),pg_temp.u(42))),0,'nothing is half published');
set local role authenticated;

select lives_ok($$select public.decide_morocco_tax_rule(null,(select (v->>'id')::uuid from t464 where k='rule'),'APPROVE','VALIDATED','TEST/0464/RULE','Validation de test du taux 464',1,'t464-rule-approval')$$,'the drafted 20 % rate can be validated');
select lives_ok($$insert into t464 values('decided',public.decide_library_service_tax_category_v1(pg_temp.u(30),(select v->>'digest' from t464 where k='reviewer_view'),true,'TEST/0464/ALL','Approbation de test 464'))$$,'the second person approves everything at once');
select is((select (v->>'decided')::int from t464 where k='decided'),2,'both services are decided');
reset role;
select is((select count(*)::int from public.service_tax_category_mappings where category_code='ACCOUNTING_ADVISORY_SERVICE' and service_id in(pg_temp.u(41),pg_temp.u(42))),2,'both mappings are published');
set local role authenticated;
select is((public.get_library_service_tax_batch_v1(pg_temp.u(30))->>'unclassified')::int,0,'nothing is left to classify');

select * from finish();
rollback;
