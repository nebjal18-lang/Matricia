begin;
set local search_path=public,private,extensions;
select plan(5);
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change) values
 ('fb432000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','bootstrap-cap-owner-432@example.invalid','',now(),'{}','{}',now(),now(),'','','','');
-- Start from a platform whose only governor is the owner (rolled back at the end).
update public.platform_user_roles set revoked_at=now() where role_code in('FINANCE_MANAGER','SUPER_ADMIN','MATRICIA_ADMIN') and revoked_at is null;
insert into public.platform_user_roles(user_id,role_code) values('fb432000-0000-4000-8000-000000000001','FINANCE_MANAGER');
create function pg_temp.act_as(p_user text,p_aal text default 'aal2') returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal',p_aal)::text,true);
$$;
select ok(position('SINGLE_ADMIN_BOOTSTRAP_CAP_REACHED' in pg_get_functiondef('public.enable_single_admin_bootstrap_v1(integer,text,text)'::regprocedure))>0,'the enabling function carries the 90-day cap');
-- First activation closed 61 days ago, opened 91 days ago: the 90-day window is over.
delete from private.single_admin_bootstrap_v1;
insert into private.single_admin_bootstrap_v1(enabled_by,reason,enabled_at,expires_at,revoked_at,revoked_by,revoke_reason)
values('fb432000-0000-4000-8000-000000000001','Démarrage de recette plafond 432',now()-interval '91 days',now()-interval '61 days',now()-interval '61 days','fb432000-0000-4000-8000-000000000001','Fermeture de recette plafond 432');
select pg_temp.act_as('fb432000-0000-4000-8000-000000000001');
select throws_ok($$select public.enable_single_admin_bootstrap_v1(7,'Nouvelle demande après le plafond','boot-432-late')$$,'55000','SINGLE_ADMIN_BOOTSTRAP_CAP_REACHED','no activation can be created after the 90-day window');
-- First activation opened 80 days ago: a 30-day request is clamped to the 10 remaining days.
delete from private.single_admin_bootstrap_v1;
insert into private.single_admin_bootstrap_v1(enabled_by,reason,enabled_at,expires_at,revoked_at,revoked_by,revoke_reason)
values('fb432000-0000-4000-8000-000000000001','Démarrage de recette plafond 432',now()-interval '80 days',now()-interval '50 days',now()-interval '50 days','fb432000-0000-4000-8000-000000000001','Fermeture de recette plafond 432');
select is(public.enable_single_admin_bootstrap_v1(30,'Renouvellement dans la fenêtre de 90 jours','boot-432-clamp')->>'outcome','SINGLE_ADMIN_BOOTSTRAP_ENABLED','a renewal inside the window is accepted');
select ok((select expires_at from private.single_admin_bootstrap_v1 where revoked_at is null)<=now()+interval '10 days'+interval '1 second','the renewal cannot end after the 90-day window');
select ok((select expires_at from private.single_admin_bootstrap_v1 where revoked_at is null)>now()+interval '9 days','the renewal keeps the days left in the window');
select * from finish();
rollback;
