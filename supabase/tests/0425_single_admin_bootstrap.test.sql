begin;
set local search_path=public,private,extensions;
select plan(18);

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change) values
 ('fb425000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','bootstrap-owner-425@example.invalid','',now(),'{}','{}',now(),now(),'','','',''),
 ('fb425000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','bootstrap-second-425@example.invalid','',now(),'{}','{}',now(),now(),'','','',''),
 ('fb425000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','bootstrap-outsider-425@example.invalid','',now(),'{}','{}',now(),now(),'','','','');
-- Start from a platform whose only governor is the owner (rolled back at the end).
update public.platform_user_roles set revoked_at=now() where role_code in('FINANCE_MANAGER','SUPER_ADMIN','MATRICIA_ADMIN') and revoked_at is null;
insert into public.platform_user_roles(user_id,role_code) values('fb425000-0000-4000-8000-000000000001','FINANCE_MANAGER');

create function pg_temp.act_as(p_user text,p_aal text default 'aal2') returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal',p_aal)::text,true);
$$;

select ok(not has_function_privilege('anon','public.enable_single_admin_bootstrap_v1(integer,text,text)','EXECUTE'),'anonymous visitors cannot enable the bootstrap');
select ok(not has_table_privilege('authenticated','private.single_admin_bootstrap_v1','SELECT'),'bootstrap rows are not directly readable');

select pg_temp.act_as('fb425000-0000-4000-8000-000000000003');
select throws_ok($$select public.enable_single_admin_bootstrap_v1(7,'Démarrage avec un seul administrateur','boot-425-outsider')$$,'42501','SINGLE_ADMIN_BOOTSTRAP_DENIED','a user without a finance role cannot enable it');

select pg_temp.act_as('fb425000-0000-4000-8000-000000000001','aal1');
select throws_ok($$select public.enable_single_admin_bootstrap_v1(7,'Démarrage avec un seul administrateur','boot-425-aal1')$$,'42501','SINGLE_ADMIN_BOOTSTRAP_DENIED','enabling requires AAL2');

select pg_temp.act_as('fb425000-0000-4000-8000-000000000001');
select throws_ok($$select public.enable_single_admin_bootstrap_v1(31,'Démarrage avec un seul administrateur','boot-425-long')$$,'22023','SINGLE_ADMIN_BOOTSTRAP_INVALID','the bootstrap lasts at most 30 days');
select is((public.get_single_admin_bootstrap_v1()->>'eligible')::boolean,true,'a platform with one governor is eligible');

-- Self-review is refused before the bootstrap.
select set_config('test.p1',public.propose_subscription_plan_version_v1('GOLD','MAD',59900,599000,50,8000,current_date,'Proposition de recette 425','plan-425-p1')::text,true);
select throws_ok($$select public.decide_subscription_plan_version_v1((current_setting('test.p1')::jsonb->>'proposal_id')::uuid,current_setting('test.p1')::jsonb->>'content_hash',false,'Décision de recette 425','plan-425-d1')$$,
 '42501','SUBSCRIPTION_PLAN_INDEPENDENT_REVIEW_REQUIRED','without bootstrap the author cannot decide their own proposal');

select set_config('test.boot',public.enable_single_admin_bootstrap_v1(7,'Démarrage avec un seul administrateur','boot-425-on')::text,true);
select is(current_setting('test.boot')::jsonb->>'outcome','SINGLE_ADMIN_BOOTSTRAP_ENABLED','the only governor enables a time-boxed bootstrap');
select is(public.enable_single_admin_bootstrap_v1(7,'Démarrage avec un seul administrateur','boot-425-on'),current_setting('test.boot')::jsonb,'enabling is idempotent');
select throws_ok($$select public.enable_single_admin_bootstrap_v1(7,'Démarrage avec un seul administrateur','boot-425-again')$$,'55000','SINGLE_ADMIN_BOOTSTRAP_ALREADY_ACTIVE','only one bootstrap is open at a time');

select is((public.decide_subscription_plan_version_v1((current_setting('test.p1')::jsonb->>'proposal_id')::uuid,current_setting('test.p1')::jsonb->>'content_hash',false,'Décision de recette 425','plan-425-d2'))->>'outcome',
 'SUBSCRIPTION_PLAN_REJECTED','during the bootstrap the only governor decides their own proposal');
select is((select count(*) from public.audit_events where action='governance.single_admin_bootstrap.self_approval' and resource_id=current_setting('test.p1')::jsonb->>'proposal_id'),1::bigint,'the self-decision is audited');
select is((select count(*) from public.event_outbox where event_type='SingleAdminBootstrapSelfApprovalV1' and payload->>'resource_id'=current_setting('test.p1')::jsonb->>'proposal_id'),1::bigint,'the self-decision emits one outbox event');

-- A second governor ends the bootstrap immediately.
insert into public.platform_user_roles(user_id,role_code) values('fb425000-0000-4000-8000-000000000002','MATRICIA_ADMIN');
select set_config('test.p2',public.propose_subscription_plan_version_v1('GOLD','MAD',64900,649000,55,8000,current_date,'Proposition de recette 425 bis','plan-425-p2')::text,true);
select throws_ok($$select public.decide_subscription_plan_version_v1((current_setting('test.p2')::jsonb->>'proposal_id')::uuid,current_setting('test.p2')::jsonb->>'content_hash',false,'Décision de recette 425','plan-425-d3')$$,
 '42501','SUBSCRIPTION_PLAN_INDEPENDENT_REVIEW_REQUIRED','a second governor ends self-review at once');
select is((public.get_single_admin_bootstrap_v1()->>'active')::boolean,false,'the status reports the bootstrap inactive with two governors');
select throws_ok($$select public.enable_single_admin_bootstrap_v1(7,'Démarrage avec un seul administrateur','boot-425-two')$$,'55000','SINGLE_ADMIN_BOOTSTRAP_SECOND_ADMIN_EXISTS','it cannot be enabled while two governors exist');

select is((public.revoke_single_admin_bootstrap_v1('Second administrateur nommé','boot-425-off'))->>'outcome','SINGLE_ADMIN_BOOTSTRAP_REVOKED','the bootstrap can be closed explicitly');
select is((select count(*) from public.audit_events where action in('governance.single_admin_bootstrap.enabled','governance.single_admin_bootstrap.revoked') and resource_id=current_setting('test.boot')::jsonb->>'bootstrap_id'),2::bigint,'enabling and closing are audited');

select * from finish();
rollback;
