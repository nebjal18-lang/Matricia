-- Statut TVA du sous-traitant : la décision de la finance est annoncée au seul sous-traitant concerné.
begin;
set local search_path=public,extensions,pg_temp;
select no_plan();
grant usage on schema extensions to authenticated,service_role;
grant execute on all functions in schema extensions to authenticated,service_role;

create function pg_temp.u(p_n integer) returns uuid language sql immutable as $$
 select ('f4680000-0000-4000-8000-'||lpad(p_n::text,12,'0'))::uuid
$$;
create function pg_temp.notify(p_declaration uuid,p_event text) returns text language sql as $$
 select public.enqueue_provider_vat_status_notifications_v1(p_declaration,p_event)->>'outcome'
$$;
create function pg_temp.recipients(p_template text) returns uuid[] language sql as $$
 select coalesce(array_agg(n.recipient_user_id order by n.recipient_user_id),'{}')
 from public.notification_instances n join public.notification_template_versions t on t.id=n.template_version_id
 where t.template_code=p_template
$$;

-- 1 propriétaire, 2 gestionnaire (ar), 3 comptabilité, 4 commercial, 5 non confirmé, 6 suspendu,
-- 7 autre sous-traitant, 8 rôle retiré : tous chez le premier sous-traitant sauf 7.
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
select pg_temp.u(n),'u'||n||'-468@example.invalid',case when n=5 then null else now() end,case when n=2 then '{"locale":"ar"}'::jsonb else '{"locale":"fr"}'::jsonb end from generate_series(1,8) n;
set local session_replication_role=replica;
insert into public.organizations(id,legal_name,display_name,country_code,status,created_by) values
 (pg_temp.u(11),'TEST468 Sous-traitant','TEST468 Sous-traitant','MA','ACTIVE',pg_temp.u(1)),
 (pg_temp.u(12),'TEST468 Autre','TEST468 Autre','MA','ACTIVE',pg_temp.u(7)),
 (pg_temp.u(13),'TEST468 Sans destinataire','TEST468 Sans destinataire','MA','ACTIVE',pg_temp.u(4));
insert into public.organization_memberships(id,organization_id,user_id,status) values
 (pg_temp.u(21),pg_temp.u(11),pg_temp.u(1),'ACTIVE'),(pg_temp.u(22),pg_temp.u(11),pg_temp.u(2),'ACTIVE'),
 (pg_temp.u(23),pg_temp.u(11),pg_temp.u(3),'ACTIVE'),(pg_temp.u(24),pg_temp.u(11),pg_temp.u(4),'ACTIVE'),
 (pg_temp.u(25),pg_temp.u(11),pg_temp.u(5),'ACTIVE'),(pg_temp.u(26),pg_temp.u(11),pg_temp.u(6),'SUSPENDED'),
 (pg_temp.u(27),pg_temp.u(12),pg_temp.u(7),'ACTIVE'),(pg_temp.u(28),pg_temp.u(11),pg_temp.u(8),'ACTIVE'),
 (pg_temp.u(29),pg_temp.u(13),pg_temp.u(4),'ACTIVE');
insert into public.organization_member_roles(membership_id,role_code,granted_by,revoked_at) values
 (pg_temp.u(21),'PROVIDER_OWNER',pg_temp.u(1),null),(pg_temp.u(22),'PROVIDER_MANAGER',pg_temp.u(1),null),
 (pg_temp.u(23),'PROVIDER_ACCOUNTING',pg_temp.u(1),null),(pg_temp.u(24),'PROVIDER_SALES',pg_temp.u(1),null),
 (pg_temp.u(25),'PROVIDER_OWNER',pg_temp.u(1),null),(pg_temp.u(26),'PROVIDER_OWNER',pg_temp.u(1),null),
 (pg_temp.u(27),'PROVIDER_OWNER',pg_temp.u(7),null),(pg_temp.u(28),'PROVIDER_ACCOUNTING',pg_temp.u(1),now()),
 (pg_temp.u(29),'PROVIDER_SALES',pg_temp.u(4),null);
-- 41 exonération validée puis clôturée, 42 refusée, 43 en attente, 44 validée sans destinataire possible.
insert into public.provider_vat_status_declarations(id,provider_organization_id,version,status,person_kind,effective_from,previously_liable,turnover_history,evidence_document_version_id,evidence_content_hash,content_hash,declared_by,correlation_id)
select pg_temp.u(d.n),pg_temp.u(d.org),d.version,'EXEMPT','NATURAL_PERSON','2026-01-01',false,'[]',pg_temp.u(90),repeat('a',64),repeat('b',64),pg_temp.u(1),pg_temp.u(91)
from (values(41,11,1),(42,11,2),(43,11,3),(44,13,1)) d(n,org,version);
insert into public.provider_vat_status_decisions(declaration_id,decision,validation_reference,reason,declaration_content_hash,decided_by,correlation_id)
select pg_temp.u(d.n),d.decision,'REF-468','Motif de décision de test',repeat('b',64),pg_temp.u(99),pg_temp.u(91)
from (values(41,'VALIDATED'),(42,'REJECTED'),(44,'VALIDATED')) d(n,decision);
insert into public.provider_vat_status_endings(declaration_id,ends_on,validation_reference,reason,declaration_content_hash,decided_by,correlation_id)
values(pg_temp.u(41),'2027-03-05','REF-468-FIN','Motif de clôture de test',repeat('b',64),pg_temp.u(99),pg_temp.u(91));
set local session_replication_role=origin;

select is((select count(*)::integer from public.notification_template_versions where status='ACTIVE' and category_code='PROVIDER_BILLING' and not mandatory
  and template_code in('PROVIDER_VAT_STATUS_VALIDATED','PROVIDER_VAT_STATUS_REJECTED','PROVIDER_VAT_EXEMPTION_ENDED') and locale in('fr-MA','ar-MA')),6,'trois messages en français et en arabe');
select ok(has_function_privilege('service_role','public.enqueue_provider_vat_status_notifications_v1(uuid,text,uuid)','execute')
  and not has_function_privilege('authenticated','public.enqueue_provider_vat_status_notifications_v1(uuid,text,uuid)','execute')
  and not has_function_privilege('anon','public.enqueue_provider_vat_status_notifications_v1(uuid,text,uuid)','execute'),'réservé au consommateur Outbox');
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
select throws_ok($$select pg_temp.notify(pg_temp.u(41),'ProviderVatStatusDecidedV1')$$,'42501','VAT_STATUS_NOTIFICATION_DENIED','un autre rôle est refusé');

select set_config('request.jwt.claims','{"role":"service_role"}',true);
select throws_ok($$select pg_temp.notify(pg_temp.u(41),'ProviderVatStatusDeclaredV1')$$,'22023','VAT_STATUS_NOTIFICATION_EVENT_INVALID','événement inconnu refusé');
select throws_ok($$select pg_temp.notify(pg_temp.u(98),'ProviderVatStatusDecidedV1')$$,'P0002','VAT_STATUS_NOTIFICATION_SOURCE_NOT_FOUND','déclaration inconnue refusée');
select throws_ok($$select pg_temp.notify(pg_temp.u(43),'ProviderVatStatusDecidedV1')$$,'55000','VAT_STATUS_NOTIFICATION_STATE_INVALID','rien avant la décision');
select throws_ok($$select pg_temp.notify(pg_temp.u(42),'ProviderVatExemptionEndedV1')$$,'55000','VAT_STATUS_NOTIFICATION_STATE_INVALID','rien sans clôture');

select is(pg_temp.notify(pg_temp.u(41),'ProviderVatStatusDecidedV1'),'NOTIFICATION_ENQUEUED','validation annoncée');
select is(pg_temp.recipients('PROVIDER_VAT_STATUS_VALIDATED'),array[pg_temp.u(1),pg_temp.u(2),pg_temp.u(3)],'propriétaire, gestionnaire et comptabilité du seul sous-traitant concerné');
select is(pg_temp.notify(pg_temp.u(41),'ProviderVatStatusDecidedV1'),'NOTIFICATION_ENQUEUED','un rejeu est accepté');
select is(cardinality(pg_temp.recipients('PROVIDER_VAT_STATUS_VALIDATED')),3,'un rejeu ne renvoie rien');
select ok((select bool_and(n.organization_id=pg_temp.u(11) and n.locale=case when n.recipient_user_id=pg_temp.u(2) then 'ar-MA' else 'fr-MA' end
  and n.cta_path=case when n.recipient_user_id=pg_temp.u(2) then '/ar' else '/fr' end||'/sous-traitant/statut-tva?organizationId='||pg_temp.u(11)::text
  and n.body not like '%Motif de décision de test%' and n.body not like '%REF-468%')
  from public.notification_instances n where n.source_aggregate_id=pg_temp.u(41)::text),'langue, lien vers l’écran, ni motif ni référence');

select is(pg_temp.notify(pg_temp.u(42),'ProviderVatStatusDecidedV1'),'NOTIFICATION_ENQUEUED','refus annoncé');
select is(pg_temp.recipients('PROVIDER_VAT_STATUS_REJECTED'),array[pg_temp.u(1),pg_temp.u(2),pg_temp.u(3)],'mêmes destinataires pour le refus');

select is(pg_temp.notify(pg_temp.u(41),'ProviderVatExemptionEndedV1'),'NOTIFICATION_ENQUEUED','clôture annoncée après la validation de la même déclaration');
select is(pg_temp.recipients('PROVIDER_VAT_EXEMPTION_ENDED'),array[pg_temp.u(1),pg_temp.u(2),pg_temp.u(3)],'mêmes destinataires pour la clôture');
select is(pg_temp.notify(pg_temp.u(41),'ProviderVatExemptionEndedV1'),'NOTIFICATION_ENQUEUED','un rejeu de clôture est accepté');
select ok((select count(*)=3 and bool_and(n.body like '%05/03/2027%') from public.notification_instances n
  join public.notification_template_versions t on t.id=n.template_version_id where t.template_code='PROVIDER_VAT_EXEMPTION_ENDED'),'le dernier jour exonéré est annoncé une seule fois à chacun');

select is(pg_temp.notify(pg_temp.u(44),'ProviderVatStatusDecidedV1'),'NOTIFICATION_NO_RECIPIENT','aucun rôle habilité : rien à envoyer');
select is((select count(*)::integer from public.notification_instances where organization_id in(pg_temp.u(12),pg_temp.u(13))),0,'aucune notification hors du sous-traitant concerné');

select * from finish();
rollback;
