begin;
set local search_path=public,extensions;
select plan(24);
grant usage on schema extensions to authenticated,service_role;
-- Plan de correction globale 4.6 (suite) : l'alerte de retard de revue se ferme toute seule quand le dossier
-- est décidé ou que l'échéance n'est plus dépassée. Fixtures synthétiques, rollback final.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('f4420000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','sla-close-admin@example.invalid','',now(),'{}','{}',now(),now()),
('f4420000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','sla-close-tenant@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code)values('f4420000-0000-4000-8000-000000000001','MATRICIA_ADMIN');
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('f4421000-0000-4000-8000-00000000000a','TEST ONLY close decided','TEST ONLY close decided','ACTIVE','f4420000-0000-4000-8000-000000000002'),
('f4421000-0000-4000-8000-00000000000b','TEST ONLY close fresh','TEST ONLY close fresh','ACTIVE','f4420000-0000-4000-8000-000000000002'),
('f4421000-0000-4000-8000-00000000000c','TEST ONLY close moved','TEST ONLY close moved','ACTIVE','f4420000-0000-4000-8000-000000000002');
insert into public.provider_profiles(provider_organization_id,company_status,overall_status,activity_summary,team_size,years_experience,created_by)values
('f4421000-0000-4000-8000-00000000000a','UNDER_REVIEW','UNDER_REVIEW','TEST ONLY close decided',1,1,'f4420000-0000-4000-8000-000000000002'),
('f4421000-0000-4000-8000-00000000000b','UNDER_REVIEW','UNDER_REVIEW','TEST ONLY close fresh',1,1,'f4420000-0000-4000-8000-000000000002'),
('f4421000-0000-4000-8000-00000000000c','UNDER_REVIEW','UNDER_REVIEW','TEST ONLY close moved',1,1,'f4420000-0000-4000-8000-000000000002');
-- Le déclencheur impose la date du serveur : on le suspend le temps de reculer les dossiers A et C.
alter table public.provider_profiles disable trigger provider_profile_review_requested_at;
update public.provider_profiles set review_requested_at=timestamptz '2020-01-06 09:00:00+00' where provider_organization_id='f4421000-0000-4000-8000-00000000000a';
update public.provider_profiles set review_requested_at=now()-interval '10 days' where provider_organization_id='f4421000-0000-4000-8000-00000000000c';
alter table public.provider_profiles enable trigger provider_profile_review_requested_at;
create function pg_temp.act_as(p_user text)returns void language plpgsql as $$
begin
 perform set_config('request.jwt.claim.sub',p_user,true),set_config('request.jwt.claims','{"sub":"'||p_user||'","role":"authenticated","aal":"aal2"}',true);
end$$;
create function pg_temp.try(p_sql text)returns text language plpgsql as $$
begin
 execute p_sql;
 return 'OK';
exception when others then return sqlstate||':'||sqlerrm;
end$$;
create function pg_temp.sweep_closed()returns text language plpgsql as $$
declare r jsonb;
begin
 set local role authenticated;
 perform pg_temp.act_as('f4420000-0000-4000-8000-000000000001');
 r:=public.sweep_admin_exceptions();
 reset role;
 return r->>'closed';
end$$;
select ok(pg_get_functiondef('public.sweep_admin_exceptions()'::regprocedure) like '%PROVIDER_REVIEW_AUTO_CLOSED%'
  and pg_get_functiondef('public.sweep_admin_exceptions()'::regprocedure) like '%organization_aliases_v1%','le balayage contient la fermeture automatique et exclut les organisations fusionnées');
-- Un utilisateur sans rôle d'administration ne peut pas lancer le balayage, donc rien ne se ferme.
set local role authenticated;
select pg_temp.act_as('f4420000-0000-4000-8000-000000000002');
select is(pg_temp.try('select public.sweep_admin_exceptions()'),'42501:ADMIN_SWEEP_DENIED','un utilisateur sans rôle d''administration ne peut pas lancer le balayage');
reset role;
-- Premier balayage : deux dossiers en retard (A, C), un dans le délai (B) ; rien à fermer.
select is(pg_temp.sweep_closed(),'0','le premier balayage ouvre les alertes sans rien fermer');
select is((select count(*)::int from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000a' and status='OPEN'),1,'une alerte ouverte pour le dossier A');
select is((select count(*)::int from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000c' and status='OPEN'),1,'une alerte ouverte pour le dossier C');
select is((select count(*)::int from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000b'),0,'aucune alerte pour le dossier B, dans le délai');
-- Un second balayage ne ferme rien tant que les dossiers sont en retard.
select is(pg_temp.sweep_closed(),'0','un second balayage ne ferme aucune alerte encore justifiée');
-- A est pris en charge par un administrateur, puis décidé.
update public.admin_work_items set status='CLAIMED',assigned_to='f4420000-0000-4000-8000-000000000001',claimed_at=now()
 where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000a';
update public.provider_profiles set company_status='VERIFIED' where provider_organization_id='f4421000-0000-4000-8000-00000000000a';
select is(pg_temp.sweep_closed(),'1','le balayage suivant ferme l''alerte du dossier décidé');
select is((select status from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000a'),'RESOLVED','l''alerte du dossier A est résolue');
select is((select resolution_code from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000a'),'PROVIDER_REVIEW_AUTO_CLOSED','le code de résolution indique une fermeture automatique');
select is((select resolution_evidence->>'cause' from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000a'),'DECIDED','la cause enregistrée est la décision du dossier');
select is((select count(*)::int from public.admin_work_item_events e join public.admin_work_items w on w.id=e.work_item_id where w.resource_type='PROVIDER_REVIEW_OVERDUE' and w.organization_id='f4421000-0000-4000-8000-00000000000a' and e.event_type='AUTOMATIC_RESOLUTION' and e.from_status='CLAIMED' and e.to_status='RESOLVED' and e.actor_user_id='f4420000-0000-4000-8000-000000000001'),1,'un événement de résolution automatique garde l''état d''origine et l''administrateur qui a lancé le balayage');
select is((select count(*)::int from public.audit_events a join public.admin_work_items w on w.id::text=a.resource_id where a.action='admin.work_item.auto_resolved' and a.actor_user_id='f4420000-0000-4000-8000-000000000001' and w.organization_id='f4421000-0000-4000-8000-00000000000a'),1,'la fermeture est auditée une fois');
select is((select count(*)::int from public.event_outbox o join public.admin_work_items w on w.id::text=o.aggregate_id where o.event_type='AdminWorkItemResolvedV1' and o.idempotency_key='sweep-close:'||w.id::text and w.organization_id='f4421000-0000-4000-8000-00000000000a'),1,'la fermeture émet un événement sortant, une seule fois');
select is((select status from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000c'),'OPEN','l''alerte du dossier C, toujours en retard, reste ouverte');
select is(pg_temp.sweep_closed(),'0','un nouveau balayage ne ferme rien de plus');
select is((select count(*)::int from public.audit_events where action='admin.work_item.auto_resolved' and metadata->>'cause'='DECIDED' and organization_id='f4421000-0000-4000-8000-00000000000a'),1,'la fermeture n''est pas auditée une seconde fois');
-- Délai allongé : l'échéance de C n'est plus dépassée, l'alerte se ferme.
set local role authenticated;
select pg_temp.act_as('f4420000-0000-4000-8000-000000000001');
select is(public.set_provider_review_sla_v1(30,75,'[]'::jsonb,'Délai long pour le test','sla-key-0442-long')->>'outcome','PROVIDER_REVIEW_SLA_CHANGED','un administrateur allonge le délai à 30 jours ouvrés');
reset role;
select is(pg_temp.sweep_closed(),'1','le balayage ferme l''alerte dont l''échéance n''est plus dépassée');
select is((select resolution_evidence->>'cause' from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000c'),'DEADLINE_MOVED','la cause enregistrée est le déplacement de l''échéance');
select is((select count(*)::int from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000a'),1,'l''alerte résolue du dossier A n''est pas rouverte');
-- Nouvelle période de revue du dossier A : une autre date de début donne une autre clé, donc une nouvelle alerte.
alter table public.provider_profiles disable trigger provider_profile_review_requested_at;
update public.provider_profiles set company_status='UNDER_REVIEW',review_requested_at=timestamptz '2020-03-02 09:00:00+00' where provider_organization_id='f4421000-0000-4000-8000-00000000000a';
alter table public.provider_profiles enable trigger provider_profile_review_requested_at;
select is(pg_temp.sweep_closed(),'0','la nouvelle alerte du dossier A n''est pas fermée tant que le retard dure');
select is((select count(*)::int from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000a'),2,'le dossier A a maintenant deux alertes : l''ancienne résolue, la nouvelle ouverte');
select is((select count(*)::int from public.admin_work_items where resource_type='PROVIDER_REVIEW_OVERDUE' and organization_id='f4421000-0000-4000-8000-00000000000a' and status='OPEN'),1,'une seule alerte ouverte pour le dossier A');
select * from finish();
rollback;
