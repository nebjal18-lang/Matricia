begin;
set local search_path=public,extensions;
select plan(32);
grant usage on schema extensions to authenticated,service_role;
-- Plan de correction globale 4.6 : délai de revue en jours ouvrés, administrable, avec alerte dans les
-- éléments de travail de l'administration. Fixtures synthétiques, rollback final.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('f4410000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','sla-admin@example.invalid','',now(),'{}','{}',now(),now()),
('f4410000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','sla-tenant@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code)values('f4410000-0000-4000-8000-000000000001','MATRICIA_ADMIN');
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('f4411000-0000-4000-8000-00000000000a','TEST ONLY sla overdue','TEST ONLY sla overdue','ACTIVE','f4410000-0000-4000-8000-000000000002'),
('f4411000-0000-4000-8000-00000000000b','TEST ONLY sla fresh','TEST ONLY sla fresh','ACTIVE','f4410000-0000-4000-8000-000000000002');
insert into public.provider_profiles(provider_organization_id,company_status,overall_status,activity_summary,team_size,years_experience,created_by)values
('f4411000-0000-4000-8000-00000000000a','UNDER_REVIEW','UNDER_REVIEW','TEST ONLY sla overdue',1,1,'f4410000-0000-4000-8000-000000000002'),
('f4411000-0000-4000-8000-00000000000b','UNDER_REVIEW','UNDER_REVIEW','TEST ONLY sla fresh',1,1,'f4410000-0000-4000-8000-000000000002');
-- Le déclencheur impose la date du serveur : on le suspend le temps de reculer le dossier A (lundi 2020-01-06).
alter table public.provider_profiles disable trigger provider_profile_review_requested_at;
update public.provider_profiles set review_requested_at=timestamptz '2020-01-06 09:00:00+00' where provider_organization_id='f4411000-0000-4000-8000-00000000000a';
alter table public.provider_profiles enable trigger provider_profile_review_requested_at;

create function pg_temp.act_as(p_user text)returns void language plpgsql as $$
begin
 perform set_config('request.jwt.claim.sub',p_user,true),set_config('request.jwt.claims',case when p_user='' then '{"role":"authenticated"}' else '{"sub":"'||p_user||'","role":"authenticated","aal":"aal2"}' end,true);
end$$;
-- Renvoie OK ou « SQLSTATE:message » pour la requête reçue.
create function pg_temp.try(p_sql text)returns text language plpgsql as $$
begin
 execute p_sql;
 return 'OK';
exception when others then return sqlstate||':'||sqlerrm;
end$$;

-- Structure, droits, immutabilité.
select ok(not has_table_privilege('authenticated','public.provider_review_sla_versions_v1','select')
  and not has_table_privilege('anon','public.provider_review_sla_versions_v1','select'),'la table des versions n''est lisible ni par anon ni par authenticated');
select ok(has_function_privilege('authenticated','public.get_provider_review_sla_v1()','execute')
  and has_function_privilege('authenticated','public.provider_review_due_at_v1(timestamptz)','execute')
  and has_function_privilege('authenticated','public.list_provider_review_deadlines_v1()','execute')
  and has_function_privilege('authenticated','public.set_provider_review_sla_v1(integer,integer,jsonb,text,text)','execute'),'authenticated peut appeler les quatre fonctions');
select ok(not has_function_privilege('anon','public.get_provider_review_sla_v1()','execute')
  and not has_function_privilege('anon','public.provider_review_due_at_v1(timestamptz)','execute')
  and not has_function_privilege('anon','public.list_provider_review_deadlines_v1()','execute')
  and not has_function_privilege('anon','public.set_provider_review_sla_v1(integer,integer,jsonb,text,text)','execute'),'anon ne peut appeler aucune des quatre fonctions');
select is(pg_temp.try('update public.provider_review_sla_versions_v1 set business_days=5 where version=1'),'55000:PROVIDER_REVIEW_SLA_VERSION_IMMUTABLE','une version existante ne peut pas être modifiée');
select is(pg_temp.try('delete from public.provider_review_sla_versions_v1 where version=1'),'55000:PROVIDER_REVIEW_SLA_VERSION_IMMUTABLE','une version existante ne peut pas être supprimée');
select is((select business_days||'/'||warning_percent||'/'||holidays::text from public.provider_review_sla_versions_v1 where version=1),'2/75/[]','la version initiale vaut 2 jours ouvrés, alerte à 75 %, aucun jour férié');

-- Lecture et calcul d'échéance par un utilisateur connecté.
set local role authenticated;
select pg_temp.act_as('f4410000-0000-4000-8000-000000000002');
select is((public.get_provider_review_sla_v1()->>'business_days')::int,2,'un utilisateur connecté lit le délai annoncé (2 jours ouvrés)');
select is(public.provider_review_due_at_v1(timestamptz '2026-12-18 09:00:00+00'),timestamptz '2026-12-22 09:00:00+00','un dépôt le vendredi échoit le mardi : le week-end ne compte pas');
select is(public.provider_review_due_at_v1(timestamptz '2026-12-14 09:00:00+00'),timestamptz '2026-12-16 09:00:00+00','un dépôt le lundi échoit le mercredi');
select is(public.provider_review_due_at_v1(timestamptz '2026-12-19 09:00:00+00'),timestamptz '2026-12-22 09:00:00+00','un dépôt le samedi échoit le mardi');
select is(public.provider_review_due_at_v1(null),null::timestamptz,'sans date de début, pas d''échéance inventée');
select pg_temp.act_as('');
select is(pg_temp.try('select public.get_provider_review_sla_v1()'),'42501:PROVIDER_REVIEW_SLA_READ_DENIED','sans utilisateur connecté, la lecture est refusée');
select is(pg_temp.try('select public.provider_review_due_at_v1(now())'),'42501:PROVIDER_REVIEW_SLA_READ_DENIED','sans utilisateur connecté, le calcul est refusé');

-- Écriture : réservée aux administrateurs, validée, idempotente.
select pg_temp.act_as('f4410000-0000-4000-8000-000000000002');
select is(pg_temp.try('select public.set_provider_review_sla_v1(3,75,''[]''::jsonb,''test refus'',''sla-key-0441-denied'')'),'42501:PROVIDER_REVIEW_SLA_WRITE_DENIED','un utilisateur sans rôle d''administration ne peut pas changer le délai');
select pg_temp.act_as('f4410000-0000-4000-8000-000000000001');
select is(pg_temp.try('select public.set_provider_review_sla_v1(0,75,''[]''::jsonb,''test jours'',''sla-key-0441-days0'')'),'22023:INVALID_PROVIDER_REVIEW_SLA','0 jour ouvré est refusé');
select is(pg_temp.try('select public.set_provider_review_sla_v1(2,49,''[]''::jsonb,''test seuil'',''sla-key-0441-warn49'')'),'22023:INVALID_PROVIDER_REVIEW_SLA','un seuil sous 50 % est refusé');
select is(pg_temp.try('select public.set_provider_review_sla_v1(2,75,''{}''::jsonb,''test fériés'',''sla-key-0441-notarray'')'),'22023:INVALID_PROVIDER_REVIEW_SLA','des jours fériés qui ne forment pas une liste sont refusés');
select is(pg_temp.try('select public.set_provider_review_sla_v1(2,75,''["2026-13-45"]''::jsonb,''test date'',''sla-key-0441-baddate'')'),'22023:INVALID_PROVIDER_REVIEW_SLA','une date férié impossible est refusée');
select is(pg_temp.try('select public.set_provider_review_sla_v1(2,75,''[]''::jsonb,''ab'',''sla-key-0441-reason'')'),'22023:INVALID_PROVIDER_REVIEW_SLA','une raison trop courte est refusée');
select is(public.set_provider_review_sla_v1(2,80,'["2026-12-22","2026-12-22"]'::jsonb,'Fête fictive de test','sla-key-0441-ok')->>'outcome','PROVIDER_REVIEW_SLA_CHANGED','un administrateur ajoute une version');
select is(public.set_provider_review_sla_v1(2,80,'["2026-12-22"]'::jsonb,'Fête fictive de test','sla-key-0441-ok')->>'outcome','PROVIDER_REVIEW_SLA_REPLAYED','la même clé et les mêmes valeurs rejouent sans nouvelle version');
select is(pg_temp.try('select public.set_provider_review_sla_v1(4,80,''["2026-12-22"]''::jsonb,''Fête fictive de test'',''sla-key-0441-ok'')'),'22023:IDEMPOTENCY_KEY_REUSED','la même clé avec d''autres valeurs est refusée');
select is(public.get_provider_review_sla_v1()->'holidays','["2026-12-22"]'::jsonb,'les jours fériés sont dédoublonnés et enregistrés');
select is(public.provider_review_due_at_v1(timestamptz '2026-12-18 09:00:00+00'),timestamptz '2026-12-23 09:00:00+00','avec un jour férié le mardi, le dépôt du vendredi échoit le mercredi');
reset role;
select is((select count(*)::int from public.provider_review_sla_versions_v1),2,'une seule version a été ajoutée');
select is((select count(*)::int from public.audit_events where action='admin.provider_review_sla.changed' and actor_user_id='f4410000-0000-4000-8000-000000000001'),1,'le changement est audité une fois');

-- Alerte : le balayage ouvre un élément de travail pour le dossier en retard, pas pour le dossier récent.
select ok((select review_due_at<clock_timestamp() from public.list_provider_review_deadlines_v1() where provider_organization_id='f4411000-0000-4000-8000-00000000000a'),'le dossier A est en retard');
select ok((select review_due_at>clock_timestamp() from public.list_provider_review_deadlines_v1() where provider_organization_id='f4411000-0000-4000-8000-00000000000b'),'le dossier B est dans le délai');
set local role authenticated;
select pg_temp.act_as('f4410000-0000-4000-8000-000000000001');
select is(pg_temp.try('select public.sweep_admin_exceptions()'),'OK','un administrateur lance le balayage des exceptions');
select is(pg_temp.try('select public.sweep_admin_exceptions()'),'OK','un second balayage ne crée pas de doublon');
reset role;
select is((select count(*)::int from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4411000-0000-4000-8000-00000000000a' and source_kind='EXCEPTION' and priority='HIGH' and resource_id='f4411000-0000-4000-8000-00000000000a:'||floor(extract(epoch from timestamptz '2020-01-06 09:00:00+00'))::bigint::text),1,'un seul élément de travail est ouvert pour le dossier en retard');
select is((select count(*)::int from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4411000-0000-4000-8000-00000000000b'),0,'aucun élément de travail pour le dossier dans le délai');
select * from finish();
rollback;
