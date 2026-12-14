begin;
set local search_path=public,extensions;
select plan(11);
-- Plan de correction globale 4.6 : date de début de revue d'un dossier sous-traitant, posée par le serveur.
-- Fixtures synthétiques limitées à cette transaction (rollback final).
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('f4360000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','review-delay@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('f4361000-0000-4000-8000-000000000001','TEST ONLY review delay A','TEST ONLY review delay A','ACTIVE','f4360000-0000-4000-8000-000000000001'),
('f4361000-0000-4000-8000-000000000002','TEST ONLY review delay B','TEST ONLY review delay B','ACTIVE','f4360000-0000-4000-8000-000000000001'),
('f4361000-0000-4000-8000-000000000003','TEST ONLY review delay C','TEST ONLY review delay C','ACTIVE','f4360000-0000-4000-8000-000000000001');

select col_type_is('public','provider_profiles','review_requested_at','timestamp with time zone','la colonne review_requested_at est un timestamptz');
select ok(not has_function_privilege('authenticated','private.provider_profile_review_requested_at_v1()','execute')
  and not has_function_privilege('anon','private.provider_profile_review_requested_at_v1()','execute'),'la fonction de déclencheur n''est exécutable ni par anon ni par authenticated');

-- Premier dépôt : le dossier entre en revue, la date est posée par le serveur.
insert into public.provider_profiles(provider_organization_id,company_status,overall_status,activity_summary,team_size,years_experience,created_by)
values('f4361000-0000-4000-8000-000000000001','UNDER_REVIEW','UNDER_REVIEW','TEST ONLY review delay A',1,1,'f4360000-0000-4000-8000-000000000001');
select ok((select review_requested_at from public.provider_profiles where provider_organization_id='f4361000-0000-4000-8000-000000000001') between clock_timestamp()-interval '1 minute' and clock_timestamp(),
  'un dossier créé en revue reçoit la date du serveur');

-- Une valeur fournie par l'appelant à la création est ignorée : la date vient du serveur.
insert into public.provider_profiles(provider_organization_id,company_status,overall_status,activity_summary,team_size,years_experience,created_by,review_requested_at)
values('f4361000-0000-4000-8000-000000000003','UNDER_REVIEW','UNDER_REVIEW','TEST ONLY review delay C',1,1,'f4360000-0000-4000-8000-000000000001',timestamptz '2020-01-01 00:00:00+00');
select ok((select review_requested_at from public.provider_profiles where provider_organization_id='f4361000-0000-4000-8000-000000000003')>clock_timestamp()-interval '1 minute',
  'une date de début imposée à la création est remplacée par celle du serveur');

-- Profil incomplet : pas de date.
insert into public.provider_profiles(provider_organization_id,activity_summary,team_size,years_experience,created_by)
values('f4361000-0000-4000-8000-000000000002','TEST ONLY review delay B',1,1,'f4360000-0000-4000-8000-000000000001');
select ok((select review_requested_at is null from public.provider_profiles where provider_organization_id='f4361000-0000-4000-8000-000000000002'),'un profil incomplet n''a pas de date de début de revue');

-- Soumission : PROFILE_INCOMPLETE vers UNDER_REVIEW pose la date.
update public.provider_profiles set company_status='UNDER_REVIEW',overall_status='UNDER_REVIEW' where provider_organization_id='f4361000-0000-4000-8000-000000000002';
select ok((select review_requested_at is not null from public.provider_profiles where provider_organization_id='f4361000-0000-4000-8000-000000000002'),'la soumission d''un profil incomplet pose la date de début de revue');

-- Une nouvelle écriture sur un dossier déjà en revue garde la date d'origine, même si l'appelant tente de la changer.
create temporary table review_a_before as select review_requested_at from public.provider_profiles where provider_organization_id='f4361000-0000-4000-8000-000000000001';
do $$ begin perform pg_sleep(0.05); end $$;
update public.provider_profiles set activity_summary='TEST ONLY review delay A resubmitted',review_requested_at=clock_timestamp()+interval '1 day' where provider_organization_id='f4361000-0000-4000-8000-000000000001';
select is((select review_requested_at from public.provider_profiles where provider_organization_id='f4361000-0000-4000-8000-000000000001'),(select review_requested_at from review_a_before),
  'une nouvelle soumission en cours de revue ne remet pas le compteur à zéro');

-- Décision : le dossier sort de la revue, la date est conservée comme trace de la dernière revue.
update public.provider_profiles set company_status='REJECTED' where provider_organization_id='f4361000-0000-4000-8000-000000000001';
select is((select review_requested_at from public.provider_profiles where provider_organization_id='f4361000-0000-4000-8000-000000000001'),(select review_requested_at from review_a_before),
  'un refus conserve la date de la dernière revue');

-- Nouvelle soumission après refus : nouvelle revue, nouvelle date.
do $$ begin perform pg_sleep(0.05); end $$;
update public.provider_profiles set company_status='UNDER_REVIEW' where provider_organization_id='f4361000-0000-4000-8000-000000000001';
select ok((select review_requested_at from public.provider_profiles where provider_organization_id='f4361000-0000-4000-8000-000000000001')>(select review_requested_at from review_a_before),
  'une nouvelle soumission après refus démarre une nouvelle revue');

-- Dossier antérieur à la colonne (en revue, sans date) : la première écriture fige la date sur updated_at d'avant.
alter table public.provider_profiles disable trigger provider_profile_review_requested_at;
update public.provider_profiles set review_requested_at=null,updated_at=clock_timestamp()-interval '3 days' where provider_organization_id='f4361000-0000-4000-8000-000000000003';
alter table public.provider_profiles enable trigger provider_profile_review_requested_at;
select ok((select review_requested_at is null from public.provider_profiles where provider_organization_id='f4361000-0000-4000-8000-000000000003'),'fixture : dossier en revue sans date de début');
update public.provider_profiles set activity_summary='TEST ONLY review delay C touched' where provider_organization_id='f4361000-0000-4000-8000-000000000003';
select ok((select review_requested_at from public.provider_profiles where provider_organization_id='f4361000-0000-4000-8000-000000000003') between clock_timestamp()-interval '3 days 1 minute' and clock_timestamp()-interval '2 days 23 hours',
  'un dossier antérieur retombe sur son updated_at d''avant, pas sur l''heure de la modification');

select*from finish();
rollback;
