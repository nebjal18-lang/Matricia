-- Commandes qui échouaient à chaque appel sur leur chemin normal. Chaque réparation remplace
-- un seul fragment de la définition en place : droits, propriétaire et reste du corps inchangés.
-- La migration s'arrête si le fragment attendu n'est pas présent.
create function pg_temp.repair_broken_command_v1(p_function regprocedure, p_from text, p_to text)
returns void language plpgsql as $$
declare definition text := pg_get_functiondef(p_function);
begin
  if position(p_from in definition) = 0 then
    raise exception 'REPAIR_FRAGMENT_MISSING: % in %', p_from, p_function;
  end if;
  execute replace(definition, p_from, p_to);
end $$;

-- 1. L'e-mail d'invitation lisait une colonne inexistante : il ne partait jamais.
select pg_temp.repair_broken_command_v1('public.load_organization_invitation_email_v1(uuid)',
  $from$select name into org_name from public.organizations$from$,
  $to$select left(coalesce(nullif(btrim(display_name), ''), legal_name), 200) into org_name from public.organizations$to$);

-- 2. Caisse 50/50 : l'alias b masquait la variable du livre ; aucun droit d'entrée n'entrait.
select pg_temp.repair_broken_command_v1('public.ingest_platform_core_pot_sources_v1(uuid,uuid,bigint,bigint,text,text,uuid)',
  $from$select b.* into pb from public.franchise_pnl_books b join public.franchise_entry_fee_schedules s on s.book_id=b.id where s.id=fe.schedule_id;$from$,
  $to$select book.* into pb from public.franchise_pnl_books book join public.franchise_entry_fee_schedules s on s.book_id=book.id where s.id=fe.schedule_id;$to$);

-- 3. Campagne soumise à approbation interne : h contient déjà la même empreinte que la variable ambiguë.
select pg_temp.repair_broken_command_v1('public.approve_marketing_campaign(uuid,integer,text,uuid)',
  $from$q.payload_hash=payload_hash$from$,
  $to$q.payload_hash=h$to$);

-- 4. Calendriers : intervalle invalide, puis variable scheduled_at ambiguë dans ON CONFLICT.
select pg_temp.repair_broken_command_v1('public.approve_assisted_marketing_calendar_v1(uuid,integer,text,uuid)',
  $from$interval'1 month-1 day'$from$, $to$interval'1 month'-interval'1 day'$to$);
select pg_temp.repair_broken_command_v1('public.approve_assisted_marketing_calendar_v1(uuid,integer,text,uuid)',
  $from$on conflict(content_version_id,social_connection_id,scheduled_at)do nothing$from$,
  $to$on conflict on constraint marketing_calendar_items_content_version_id_social_connecti_key do nothing$to$);
select pg_temp.repair_broken_command_v1('public.generate_due_marketing_calendars_v1(date,uuid)',
  $from$interval'1 month-1 day'$from$, $to$interval'1 month'-interval'1 day'$to$);
select pg_temp.repair_broken_command_v1('public.generate_due_marketing_calendars_v1(date,uuid)',
  $from$on conflict(content_version_id,social_connection_id,scheduled_at) do nothing$from$,
  $to$on conflict on constraint marketing_calendar_items_content_version_id_social_connecti_key do nothing$to$);

-- La validation groupée d'un calendrier approuve des campagnes. Devenue exécutable, elle ne doit
-- pas contourner une règle d'approbation interne : elle est alors refusée.
select pg_temp.repair_broken_command_v1('public.approve_assisted_marketing_calendar_v1(uuid,integer,text,uuid)',
  $from$update public.marketing_campaigns c set status='APPROVED',approved_by=a$from$,
  $to$if exists(select 1 from public.business_approval_policy_versions p where p.organization_id=cal.organization_id
      and p.policy_key='MARKETING_CAMPAIGN_APPROVAL'and p.resource_type='MARKETING_CAMPAIGN'and p.status='ACTIVE'and p.effective_from<=clock_timestamp()) then
    raise exception'APPROVED_BUSINESS_REQUEST_REQUIRED'using errcode='42501';
  end if;
  update public.marketing_campaigns c set status='APPROVED',approved_by=a$to$);

-- 5. Pièce jointe d'une demande d'assistance : l'alias d masquait la variable du document.
select pg_temp.repair_broken_command_v1('public.authorize_client_assistance_document(uuid,uuid)',
  $from$select * into d from public.client_compliance_documents d where d.id=p_document_id and d.organization_id=r.organization_id and d.status='VERIFIED'and d.scan_status='CLEAN'and(d.expires_on is null or d.expires_on>=current_date)and exists(select 1 from private.client_document_scan_results s where s.id=d.current_scan_result_id and s.document_id=d.id and s.organization_id=d.organization_id and s.result='CLEAN'and s.computed_sha256=d.declared_sha256);$from$,
  $to$select doc.* into d from public.client_compliance_documents doc where doc.id=p_document_id and doc.organization_id=r.organization_id and doc.status='VERIFIED'and doc.scan_status='CLEAN'and(doc.expires_on is null or doc.expires_on>=current_date)and exists(select 1 from private.client_document_scan_results s where s.id=doc.current_scan_result_id and s.document_id=doc.id and s.organization_id=doc.organization_id and s.result='CLEAN'and s.computed_sha256=doc.declared_sha256);$to$);

-- 6. Contrat soumis à approbation interne : les politiques n'ont pas de colonne status. L'empreinte
--    retient si chaque modèle est encore applicable (approuvé, en cours de validité, non remplacé).
select pg_temp.repair_broken_command_v1('private.client_approval_command_source_v1(uuid,text,jsonb)',
  $from$'template_status',t.status,$from$,
  $to$'template_applicable',private.contract_policy_applicable_v1(t.id,sr.library_id,sr.service_id,v.currency,(private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca'))::date,(select o.country_code from public.organizations o where o.id=sr.client_organization_id)),$to$);
select pg_temp.repair_broken_command_v1('private.client_approval_command_source_v1(uuid,text,jsonb)',
  $from$'commission_status',c.status)$from$,
  $to$'commission_applicable',private.contract_policy_applicable_v1(c.id,sr.library_id,sr.service_id,v.currency,(private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca'))::date,(select o.country_code from public.organizations o where o.id=sr.client_organization_id)))$to$);

-- 7. Supervision : la variable result masquait la colonne result des rapprochements.
select pg_temp.repair_broken_command_v1('public.list_admin_v41_overview(integer)',
  $from$from public.payment_reconciliation_items where result<>'MATCHED'$from$,
  $to$from public.payment_reconciliation_items item where item.result<>'MATCHED'$to$);

-- 8. Nouvelle invitation d'un candidat franchisé : application_id était ambigu dans ON CONFLICT.
select pg_temp.repair_broken_command_v1('public.open_franchise_application_invite_v1(text,text,text,text,text,text,text)',
  $from$on conflict (application_id, idempotency_key) do nothing;$from$,
  $to$on conflict on constraint franchise_application_events_application_id_idempotency_key_key do nothing;$to$);

drop function pg_temp.repair_broken_command_v1(regprocedure, text, text);
