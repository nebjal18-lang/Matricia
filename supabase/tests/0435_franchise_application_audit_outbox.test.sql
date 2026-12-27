begin;
set local search_path=public,extensions;
select plan(9);
grant usage on schema extensions to authenticated,service_role;
-- Plan de correction globale 4.3 : chaque changement de statut d'une candidature franchise
-- est audité et publié dans l'Event Outbox. Fixtures synthétiques, rollback final.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('f4350000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','franchise-audit@example.invalid','',now(),'{}','{}',now(),now());
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{"role":"service_role"}',true);
set local role service_role;
create temporary table opened435(result uuid);
grant all on opened435 to service_role;
insert into opened435 select public.submit_franchise_application('Candidat Test Quatre Cent Trente-Cinq','candidat-435@example.invalid','CASABLANCA_SETTAT','Consultant indépendant avec dix ans d''expérience','Comptabilité','Disponible à temps plein','Motivation de test pour la candidature quatre cent trente-cinq.','fr',repeat('a',64));
reset role;
select ok((select count(*)from public.franchise_applications where reply_email='candidat-435@example.invalid')=1,'fixture : la candidature est déposée par la fonction réelle');
select ok(exists(select 1 from public.audit_events a join public.franchise_applications f on f.id::text=a.resource_id where f.reply_email='candidat-435@example.invalid'and a.action='franchise.application.status_changed'and a.resource_type='franchise_application'and a.actor_type='SYSTEM'and a.metadata->>'to_status'='REGISTERED'),'le dépôt est audité (acteur SYSTEM, statut REGISTERED)');
select ok(exists(select 1 from public.event_outbox o join public.franchise_applications f on f.id::text=o.aggregate_id where f.reply_email='candidat-435@example.invalid'and o.event_type='FranchiseApplicationStatusChangedV1'and o.payload->>'to_status'='REGISTERED'),'le dépôt est publié dans l''Event Outbox');
select ok(not exists(select 1 from public.audit_events where metadata::text ilike '%Candidat Test Quatre%'or metadata::text ilike '%candidat-435@example.invalid%'or metadata::text ilike '%'||repeat('a',64)||'%'),'l''audit ne contient ni nom, ni e-mail, ni empreinte IP du candidat');
select ok(not exists(select 1 from public.event_outbox where payload::text ilike '%Candidat Test Quatre%'or payload::text ilike '%candidat-435@example.invalid%'or payload::text ilike '%'||repeat('a',64)||'%'),'l''Event Outbox ne contient aucune donnée personnelle du candidat');
-- Une transition avec acteur humain est auditée avec son identifiant.
insert into public.franchise_application_events(application_id,from_status,to_status,reason,actor_user_id,idempotency_key)
select id,'REGISTERED','COMPANY_REVIEW','TEST ONLY revue des pièces société','f4350000-0000-4000-8000-000000000001','TEST435-REVIEW-1'from public.franchise_applications where reply_email='candidat-435@example.invalid';
select ok(exists(select 1 from public.audit_events a join public.franchise_applications f on f.id::text=a.resource_id where f.reply_email='candidat-435@example.invalid'and a.actor_type='USER'and a.actor_user_id='f4350000-0000-4000-8000-000000000001'and a.metadata->>'from_status'='REGISTERED'and a.metadata->>'to_status'='COMPANY_REVIEW'),'une revue humaine est auditée avec son acteur et ses statuts');
select is((select count(*)from public.audit_events a join public.franchise_applications f on f.id::text=a.resource_id where f.reply_email='candidat-435@example.invalid'and a.action='franchise.application.status_changed'),2::bigint,'une ligne d''audit par changement de statut');
select is((select count(*)from public.event_outbox o join public.franchise_applications f on f.id::text=o.aggregate_id where f.reply_email='candidat-435@example.invalid'and o.event_type='FranchiseApplicationStatusChangedV1'),2::bigint,'un événement publié par changement de statut');
select is((select count(distinct idempotency_key)from public.event_outbox o join public.franchise_applications f on f.id::text=o.aggregate_id where f.reply_email='candidat-435@example.invalid'and o.event_type='FranchiseApplicationStatusChangedV1'),2::bigint,'chaque événement porte sa propre clé d''idempotence');
select*from finish();
rollback;
