-- Backfill manuel des personas demo visibles dans le diagnostic du 2026-12-02.
-- Executer UNE FOIS dans Supabase SQL Editor, apres lecture des preconditions.
-- Les donnees sont fictives et restent en brouillon / non verifiees.
-- Aucune approbation, livre financier, facture, paiement ou qualification n'est cree.
-- Rejouable : les lignes existantes sont conservees. Une erreur annule tout le lot.

begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $demo$
declare
  client record;
  v_user_id uuid;
  v_case_id uuid;
  v_ice text;
  v_if text;
  v_rc text;
  v_profile jsonb;
  v_snapshot jsonb;
  v_service_id uuid;
  v_franchise_id uuid := '73378a53-81fd-48fa-8771-7f4e96f9239f';
  v_franchise_org uuid := 'bce63128-f516-4ed9-8340-5f0a44e3d48d';
  v_provider_org uuid := '4a674429-ba62-499d-826d-fdce9b4b5fb3';
  v_provider_user uuid;
  v_franchise_user uuid;
  v_territory_version uuid;
  v_prospect_id uuid;
  v_seen_clients integer := 0;
begin
  -- La liste est celle du diagnostic joint, sans decouverte large d'autres tenants.
  for client in
    select targets.organization_id, targets.seq, targets.sector, o.*
    from (values
      ('55030ac9-a77e-4725-b9b9-b7bc360e6f43'::uuid, 1, 'Achats, logistique et supply chain'),
      ('702c0f63-199a-4859-afca-560d096c62c4'::uuid, 2, 'Assurance et gestion des risques'),
      ('3d0c9b86-0b63-4657-8051-9dcaae817d8d'::uuid, 3, 'BTP, immobilier et maintenance'),
      ('e4bac223-6cf4-4f72-b53d-fcbbe875ec4c'::uuid, 4, 'Commercial, vente et experience client'),
      ('12695045-db89-4c54-9c2b-7b95157ac545'::uuid, 5, 'Communication, marketing et creation'),
      ('5e954e8d-eeed-4e56-b202-90adf0f2e92d'::uuid, 6, 'Comptabilite, fiscalite et finance'),
      ('e5c20ace-4843-4537-94ae-c5531d87f967'::uuid, 7, 'Juridique, conformite et gouvernance'),
      ('4601cb45-20cc-47eb-a64b-daa341e3a4bd'::uuid, 8, 'Qualite, HSE et certifications'),
      ('6f064e9c-be3a-4b84-a6dc-b4e2cf7a8e44'::uuid, 9, 'Ressources humaines et formation')
    ) as targets(organization_id, seq, sector)
    join public.organizations o on o.id = targets.organization_id
    order by targets.seq
  loop
    v_seen_clients := v_seen_clients + 1;
    select u.id into v_user_id
    from auth.users u
    join public.organization_memberships m on m.user_id = u.id
      and m.organization_id = client.organization_id and m.status = 'ACTIVE'
    join public.organization_member_roles r on r.membership_id = m.id
      and r.role_code = 'CLIENT_OWNER' and r.revoked_at is null
    where lower(u.email) = 'demo.client@matricia.test'
      and u.deleted_at is null
      and u.raw_app_meta_data ->> 'matricia_demo' = 'true'
      and u.raw_app_meta_data ->> 'demo_persona' = 'client'
      and client.status = 'ACTIVE'
    limit 1;
    if v_user_id is null then
      raise exception 'DEMO_CLIENT_TARGET_INVALID: %', client.organization_id;
    end if;

    select id into v_case_id from public.client_compliance_cases
    where organization_id = client.organization_id for update;
    if v_case_id is null then
      insert into public.client_compliance_cases(organization_id, created_by)
      values (client.organization_id, v_user_id) returning id into v_case_id;
    end if;

    -- Ne pas toucher a un dossier deja engage dans une vraie revue.
    if exists (select 1 from public.client_compliance_cases
               where id = v_case_id and status <> 'PROFILE_IN_PROGRESS') then
      if not exists (select 1 from public.client_profile_versions
                     where compliance_case_id = v_case_id) then
        raise exception 'DEMO_CLIENT_CASE_ALREADY_IN_REVIEW: %', client.organization_id;
      end if;
      continue;
    end if;
    if exists (select 1 from public.client_profile_versions
               where compliance_case_id = v_case_id) then
      continue;
    end if;

    v_ice := 'DEMO' || lpad(client.seq::text, 11, '0');
    v_if := 'DEMOIF' || lpad(client.seq::text, 4, '0');
    v_rc := 'DEMORC' || lpad(client.seq::text, 4, '0');
    if exists (select 1 from public.organization_identifiers i
               where i.identifier_type = 'ICE' and i.is_active
                 and i.normalized_value = v_ice and i.organization_id <> client.organization_id) then
      raise exception 'DEMO_ICE_COLLISION: %', client.organization_id;
    end if;
    if not exists (select 1 from public.organization_identifiers i
                   where i.organization_id = client.organization_id
                     and i.identifier_type = 'ICE' and i.is_active) then
      insert into public.organization_identifiers
        (organization_id, identifier_type, normalized_value, verification_status, is_active)
      values (client.organization_id, 'ICE', v_ice, 'UNVERIFIED', true);
    end if;
    -- Les identifiants sont explicitement synthetiques et jamais verifies.
    if exists (select 1 from public.organization_identifiers i
               where i.organization_id = client.organization_id and i.is_active
                 and ((i.identifier_type = 'IF' and i.normalized_value <> v_if)
                   or (i.identifier_type = 'RC' and i.normalized_value <> v_rc))) then
      raise exception 'DEMO_CLIENT_IDENTIFIER_ALREADY_EXISTS: %', client.organization_id;
    end if;
    insert into public.organization_identifiers
      (organization_id, identifier_type, normalized_value, verification_status, is_active)
    values
      (client.organization_id, 'IF', v_if, 'UNVERIFIED', true),
      (client.organization_id, 'RC', v_rc, 'UNVERIFIED', true)
    on conflict (organization_id, identifier_type, normalized_value) do nothing;

    v_profile := jsonb_build_object(
      'legal_form', 'SARL de demonstration',
      'incorporation_date', '2020-01-01',
      'activity', 'Scenario fictif Matricia : ' || client.sector,
      'sector', client.sector,
      'employee_count', 12,
      'registered_city', 'Casablanca',
      'registered_address', jsonb_build_object('line1', 'Adresse fictive de demonstration', 'postal_code', '', 'country_code', 'MA'),
      'contact', jsonb_build_object('phone', '0000000000', 'email', 'demo.client@matricia.test'),
      'representative', jsonb_build_object(
        'first_name', 'Equipe', 'last_name', 'Demo', 'title', 'Responsable fictif',
        'email', 'demo.client@matricia.test', 'phone', '0000000000',
        'power', 'Mandat fictif limite a la demonstration'),
      'declarations', jsonb_build_object('accuracy_confirmed', true, 'representation_authorized', true),
      'if_number', v_if, 'rc_number', v_rc,
      'demo_only', true, 'demo_seed', '20261202_demo_persona_backfill'
    );
    perform private.validate_client_profile_payload(v_profile);
    select jsonb_build_object(
      'legal_name', client.legal_name, 'display_name', client.display_name,
      'country_code', client.country_code, 'row_version', client.row_version,
      'demo_only', true,
      'identifiers', coalesce((select jsonb_object_agg(i.identifier_type, i.normalized_value::text)
        from public.organization_identifiers i
        where i.organization_id = client.organization_id and i.is_active), '{}'::jsonb)
    ) into v_snapshot;
    insert into public.client_profile_versions
      (compliance_case_id, organization_id, version, profile_data,
       organization_snapshot, source_organization_row_version, created_by)
    values (v_case_id, client.organization_id, 1, v_profile,
            v_snapshot, client.row_version, v_user_id);
    update public.client_compliance_cases
      set current_profile_version = 1
      where id = v_case_id and status = 'PROFILE_IN_PROGRESS';
    insert into public.audit_events
      (organization_id, actor_user_id, actor_type, action, resource_type,
       resource_id, correlation_id, metadata, event_hash)
    values (client.organization_id, v_user_id, 'USER', 'demo.client.profile.seeded',
            'client_compliance_case', v_case_id::text, extensions.gen_random_uuid(),
            jsonb_build_object('profile_version', 1, 'demo_only', true), repeat('0',64));
    insert into public.event_outbox
      (organization_id, aggregate_type, aggregate_id, event_type,
       correlation_id, payload, idempotency_key)
    values (client.organization_id, 'client_compliance_case', v_case_id::text,
            'ClientProfileVersionCreatedV1', extensions.gen_random_uuid(),
            jsonb_build_object('compliance_case_id', v_case_id,
                               'organization_id', client.organization_id,
                               'profile_version', 1, 'demo_only', true),
            'demo-client-profile-v1:' || client.organization_id::text)
    on conflict do nothing;
  end loop;
  if v_seen_clients <> 9 then raise exception 'DEMO_CLIENT_TARGET_COUNT_CHANGED: %', v_seen_clients; end if;

  -- Sous-traitant regional deja rattache, mais profil et service absents.
  select u.id into v_provider_user
  from auth.users u
  join public.organization_memberships m on m.user_id = u.id
    and m.organization_id = v_provider_org and m.status = 'ACTIVE'
  join public.organization_member_roles r on r.membership_id = m.id
    and r.role_code = 'PROVIDER_OWNER' and r.revoked_at is null
  join private.demo_workspace_organizations_v1 d on d.organization_id = m.organization_id
    and d.persona = 'provider' and d.territory_code = 'TANGER_TETOUAN_AL_HOCEIMA'
  where lower(u.email) = 'demo.st.tanger-tetouan-al-hoceima.a@matricia.test'
    and u.deleted_at is null
    and u.raw_app_meta_data ->> 'matricia_demo' = 'true'
    and u.raw_app_meta_data ->> 'demo_persona' = 'provider'
  limit 1;
  if v_provider_user is null then raise exception 'DEMO_PROVIDER_TARGET_INVALID'; end if;
  insert into public.provider_profiles
    (provider_organization_id, activity_summary, team_size, years_experience,
     accounting_contact_email, created_by)
  values (v_provider_org,
          'Presentation fictive des services numeriques et de communication pour la demonstration Matricia.',
          1, 0, 'demo.st.tanger-tetouan-al-hoceima.a@matricia.test', v_provider_user)
  on conflict (provider_organization_id) do nothing;
  if found then
    insert into public.audit_events
      (organization_id, actor_user_id, actor_type, action, resource_type,
       resource_id, correlation_id, metadata, event_hash)
    values (v_provider_org, v_provider_user, 'USER', 'demo.provider.profile.seeded',
            'provider_profile', v_provider_org::text, extensions.gen_random_uuid(),
            jsonb_build_object('demo_only', true), repeat('0',64));
  end if;

  select s.id into v_service_id
  from public.catalog_services s
  join public.franchises f on f.library_id = s.library_id
  where f.id = v_franchise_id and s.status not in ('RETIRED', 'ARCHIVED')
  order by case when s.status = 'PUBLISHED' then 0 else 1 end, s.code
  limit 1;
  if v_service_id is null then raise exception 'DEMO_FRANCHISE_CATALOG_SERVICE_MISSING'; end if;
  if not exists (select 1 from public.provider_services
                 where provider_organization_id = v_provider_org) then
    insert into public.provider_services
      (provider_organization_id, service_id, request_status, requested_by)
    values (v_provider_org, v_service_id, 'DRAFT', v_provider_user)
    on conflict (provider_organization_id, service_id) do nothing;
    if found then
      insert into public.audit_events
        (organization_id, actor_user_id, actor_type, action, resource_type,
         resource_id, correlation_id, metadata, event_hash)
      values (v_provider_org, v_provider_user, 'USER', 'demo.provider.service.seeded',
              'provider_service', v_service_id::text, extensions.gen_random_uuid(),
              jsonb_build_object('demo_only', true, 'request_status', 'DRAFT'), repeat('0',64));
    end if;
  end if;

  -- Franchise regionale : relier le prestataire deja inscrit, sans inventer
  -- une invitation envoyee ni une activite commerciale passee.
  select u.id into v_franchise_user
  from auth.users u
  join public.organization_memberships m on m.user_id = u.id
    and m.organization_id = v_franchise_org and m.status = 'ACTIVE'
  join public.organization_member_roles r on r.membership_id = m.id
    and r.role_code = 'FRANCHISE_OWNER' and r.revoked_at is null
  join private.demo_workspace_organizations_v1 d on d.organization_id = m.organization_id
    and d.persona = 'franchise' and d.territory_code = 'TANGER_TETOUAN_AL_HOCEIMA'
  where lower(u.email) = 'demo.franchise.tanger-tetouan-al-hoceima@matricia.test'
    and u.deleted_at is null
    and u.raw_app_meta_data ->> 'matricia_demo' = 'true'
    and u.raw_app_meta_data ->> 'demo_persona' = 'franchise'
  limit 1;
  select m.territory_version_id into v_territory_version
  from public.franchises f
  join public.franchise_mandate_versions m on m.id = f.current_mandate_version_id
  where f.id = v_franchise_id and f.operator_organization_id = v_franchise_org
    and f.status = 'ACTIVE' and m.contract_snapshot ->> 'mode' = 'NON_CONTRACTUAL_DEMO';
  if v_franchise_user is null or v_territory_version is null then
    raise exception 'DEMO_FRANCHISE_TARGET_INVALID';
  end if;
  select id into v_prospect_id from public.franchise_crm_prospects
  where franchise_id = v_franchise_id
    and contact_email = 'demo.st.tanger-tetouan-al-hoceima.a@matricia.test'
    and prospect_type = 'PROVIDER';
  if v_prospect_id is null then
    insert into public.franchise_crm_prospects
      (franchise_id, territory_version_id, prospect_type, display_name,
       contact_email, organization_name, source_code, pipeline_stage,
       linked_organization_id, owner_user_id, created_by)
    values (v_franchise_id, v_territory_version, 'PROVIDER', 'Detroit Soft Services - Demo',
            'demo.st.tanger-tetouan-al-hoceima.a@matricia.test', 'Detroit Soft Services',
            'DEMO_EXISTING_PROVIDER', 'REGISTERED', v_provider_org,
            v_franchise_user, v_franchise_user)
    returning id into v_prospect_id;
    insert into public.audit_events
      (organization_id, actor_user_id, actor_type, action, resource_type,
       resource_id, correlation_id, metadata, event_hash)
    values (v_franchise_org, v_franchise_user, 'USER', 'demo.franchise.registered_provider.seeded',
            'franchise_prospect', v_prospect_id::text, extensions.gen_random_uuid(),
            jsonb_build_object('demo_only', true, 'linked_organization_id', v_provider_org), repeat('0',64));
  end if;
  insert into public.franchise_performance_objective_versions
    (franchise_id, objective_code, version, title_fr, title_ar,
     target_value, current_value, unit_code, status, owner_user_id,
     starts_on, due_on, rule_version, evidence_refs, created_by)
  values (v_franchise_id, 'DEMO_PROVIDER_NETWORK', 1,
          'Constituer un reseau de trois prestataires de demonstration',
          'بناء شبكة من ثلاثة مزودي خدمات تجريبيين',
          3, 1, 'PROVIDER', 'ACTIVE', v_franchise_user,
          current_date, current_date + 90, 'DEMO_PLAN_V1',
          jsonb_build_array(jsonb_build_object('prospect_id', v_prospect_id, 'demo_only', true)),
          v_franchise_user)
  on conflict (franchise_id, objective_code, version) do nothing;
end
$demo$;

commit;

-- Controle apres commit : une seule ligne recapitulant les 11 cibles.
select
  (select count(*) from public.client_compliance_cases c
    where c.organization_id = any (array[
      '55030ac9-a77e-4725-b9b9-b7bc360e6f43',
      '702c0f63-199a-4859-afca-560d096c62c4',
      '3d0c9b86-0b63-4657-8051-9dcaae817d8d',
      'e4bac223-6cf4-4f72-b53d-fcbbe875ec4c',
      '12695045-db89-4c54-9c2b-7b95157ac545',
      '5e954e8d-eeed-4e56-b202-90adf0f2e92d',
      '4601cb45-20cc-47eb-a64b-daa341e3a4bd',
      'e5c20ace-4843-4537-94ae-c5531d87f967',
      '6f064e9c-be3a-4b84-a6dc-b4e2cf7a8e44']::uuid[])
      and c.current_profile_version is not null) as client_profiles_ready,
  (select count(*) from public.provider_profiles p
    where p.provider_organization_id = '4a674429-ba62-499d-826d-fdce9b4b5fb3') as provider_profiles_ready,
  (select count(*) from public.provider_services s
    where s.provider_organization_id = '4a674429-ba62-499d-826d-fdce9b4b5fb3') as provider_services_ready,
  (select count(*) from public.franchise_crm_prospects p
    where p.franchise_id = '73378a53-81fd-48fa-8771-7f4e96f9239f') as franchise_prospects_ready,
  (select count(*) from public.franchise_pnl_books b
    where b.franchise_organization_id = 'bce63128-f516-4ed9-8340-5f0a44e3d48d') as franchise_finance_books;
