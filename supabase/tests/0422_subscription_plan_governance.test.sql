begin;
set local search_path=public,private,extensions;
select plan(15);

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
 ('fb422000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','plan-author-422@example.invalid','',now(),'{}','{}',now(),now()),
 ('fb422000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','plan-reviewer-422@example.invalid','',now(),'{}','{}',now(),now()),
 ('fb422000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','plan-outsider-422@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code) values('fb422000-0000-4000-8000-000000000001','FINANCE_MANAGER'),('fb422000-0000-4000-8000-000000000002','MATRICIA_ADMIN') on conflict do nothing;

select ok(not has_table_privilege('authenticated','private.subscription_plan_proposals_v1','SELECT'),'proposals are not directly readable');
select ok(not has_function_privilege('anon','public.propose_subscription_plan_version_v1(text,text,bigint,bigint,bigint,integer,date,text,text)','EXECUTE'),'anonymous visitors cannot propose offers');

select set_config('request.jwt.claims','{"sub":"fb422000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.propose_subscription_plan_version_v1('GOLD','MAD',59900,599000,40,8000,current_date,'Offre de recette 422','plan-422-outsider')$$,'42501','SUBSCRIPTION_PLAN_GOVERNANCE_DENIED','a user without finance role cannot propose');

select set_config('request.jwt.claims','{"sub":"fb422000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
select throws_ok($$select public.propose_subscription_plan_version_v1('GOLD','MAD',59900,599000,40,8000,current_date,'Offre de recette 422','plan-422-aal1')$$,'42501','SUBSCRIPTION_PLAN_GOVERNANCE_DENIED','strong authentication is required');

select set_config('request.jwt.claims','{"sub":"fb422000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.propose_subscription_plan_version_v1('GOLD','MAD',-1,599000,40,8000,current_date,'Offre de recette 422','plan-422-negative')$$,'22023','SUBSCRIPTION_PLAN_PROPOSAL_INVALID','negative prices are refused');
select set_config('test.proposal',public.propose_subscription_plan_version_v1('GOLD','MAD',59900,599000,40,8000,current_date,'Offre de recette 422','plan-422-first')::text,true);
select is(public.propose_subscription_plan_version_v1('GOLD','MAD',59900,599000,40,8000,current_date,'Offre de recette 422','plan-422-first'),current_setting('test.proposal')::jsonb,'a replayed proposal returns the same receipt');
select throws_ok(format($$select public.decide_subscription_plan_version_v1(%L,%L,true,'Validation de recette 422','plan-422-self')$$,current_setting('test.proposal')::jsonb->>'proposal_id',current_setting('test.proposal')::jsonb->>'content_hash'),'42501','SUBSCRIPTION_PLAN_INDEPENDENT_REVIEW_REQUIRED','the author cannot approve their own proposal');

select set_config('request.jwt.claims','{"sub":"fb422000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok(format($$select public.decide_subscription_plan_version_v1(%L,%L,true,'Validation de recette 422','plan-422-stale')$$,current_setting('test.proposal')::jsonb->>'proposal_id',repeat('0',64)),'PT409','SUBSCRIPTION_PLAN_PROPOSAL_STALE','a stale review is refused');
select set_config('test.decision',public.decide_subscription_plan_version_v1((current_setting('test.proposal')::jsonb->>'proposal_id')::uuid,current_setting('test.proposal')::jsonb->>'content_hash',true,'Validation de recette 422','plan-422-approve')::text,true);
select is(current_setting('test.decision')::jsonb->>'outcome','SUBSCRIPTION_PLAN_PUBLISHED','an independent reviewer publishes the version');
select is((select monthly_price_minor from public.get_public_subscription_plans() where code='GOLD'),'59900','the public offer shows the exact published price');

-- A second published version supersedes the first one in every projection.
select set_config('request.jwt.claims','{"sub":"fb422000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('test.proposal2',public.propose_subscription_plan_version_v1('GOLD','MAD',64900,649000,45,8000,current_date,'Hausse de recette 422','plan-422-second')::text,true);
select set_config('request.jwt.claims','{"sub":"fb422000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select public.decide_subscription_plan_version_v1((current_setting('test.proposal2')::jsonb->>'proposal_id')::uuid,current_setting('test.proposal2')::jsonb->>'content_hash',true,'Validation de recette 422 bis','plan-422-approve-2');
select is((select array_agg(monthly_price_minor) from public.get_public_subscription_plans() where code='GOLD'),array['64900'],'only the latest version of an offer is public');
select is((select count(*)::int from public.subscription_plan_versions v join public.subscription_plans p on p.id=v.plan_id where p.code='GOLD' and v.monthly_price_minor in(59900,64900)),2,'earlier versions remain immutable for existing subscriptions');
select is((select count(*)::int from public.subscription_plan_versions v join public.subscription_plans p on p.id=v.plan_id where p.code='GOLD' and v.status='ACTIVE'),1,'an unused earlier version is retired, never two active versions');
select throws_ok($q$update public.subscription_plan_versions set monthly_price_minor=1 where monthly_price_minor=64900$q$,'55000','IMMUTABLE_RECORD','published prices stay immutable');
select is((select count(*)::int from public.audit_events where resource_type='subscription_plan_proposal' and actor_user_id in('fb422000-0000-4000-8000-000000000001','fb422000-0000-4000-8000-000000000002')),4,'every proposal and decision is audited');

select * from finish();
rollback;
