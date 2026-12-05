-- Lecture seule apres 20261202090000_demo_franchise_contract_label_guard.sql.
-- Une etiquette historique CONTRACTUAL ne prouve aucun contrat; les mandats
-- historiques sont immuables. Aucun livre financier ne doit etre fabrique.
with function_source as (
  select pg_get_functiondef(
    'public.ensure_demo_franchise_persona_v1(uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text)'::regprocedure
  ) as definition
),
franchise_facts as (
  select f.id, f.activation_mode, m.contract_snapshot ->> 'mode' as raw_contract_mode,
         m.rights_snapshot ->> 'origin' as mandate_origin,
         exists (
           select 1 from public.franchise_approval_requests q
           join public.franchise_approval_decisions d on d.approval_request_id = q.id
           where q.franchise_id = f.id and q.mandate_version_id = m.id
             and q.status = 'APPROVED' and d.decision = 'APPROVE'
             and d.decided_by <> q.requested_by
             and d.mandate_content_hash = m.content_hash
         ) as independently_approved,
         exists (
           select 1 from public.franchise_activation_evidence e
           where e.franchise_id = f.id
             and e.active_mandate_version_id = f.current_mandate_version_id
             and e.activation_mode = 'CONTRACTUAL'
             and e.legal_proof_snapshot is not null
         ) as legal_activation,
         (select count(*) from public.franchise_pnl_books b
          where b.franchise_organization_id = f.operator_organization_id) as finance_books
  from public.franchises f
  join public.franchise_mandate_versions m on m.id = f.current_mandate_version_id
  where f.id in (
    '93824bab-2ce0-47e0-b550-43342ccaf1bf',
    '73378a53-81fd-48fa-8771-7f4e96f9239f'
  )
)
select 'future_global_demo_mandate' as control,
       case when strpos(definition, 'DEMO_FRANCHISE_STRICT_IDENTITY_V2') > 0
                 and strpos(definition, 'jsonb_build_object(''origin'', ''demo'', ''mode'', ''NON_CONTRACTUAL_DEMO'')') > 0
                 and strpos(definition, 'jsonb_build_object(''origin'', ''demo'', ''mode'', ''CONTRACTUAL'')') = 0
            then 'OK' else 'PATCH_NOT_APPLIED' end as result,
       jsonb_build_object('future_mode', 'NON_CONTRACTUAL_DEMO') as details
from function_source
union all
select 'global_demo_franchise_history',
       case when mandate_origin = 'demo' and raw_contract_mode = 'CONTRACTUAL'
                     and not independently_approved and not legal_activation
            then 'LEGACY_LABEL_REVIEW'
            when independently_approved and legal_activation then 'CONTRACTUAL_WITH_EVIDENCE'
            else 'DEMO_UNVERIFIED' end,
       jsonb_build_object('franchise_id', id, 'raw_contract_mode', raw_contract_mode,
                          'activation_mode', activation_mode,
                          'independently_approved', independently_approved,
                          'legal_activation', legal_activation,
                          'finance_books', finance_books)
from franchise_facts
where id = '93824bab-2ce0-47e0-b550-43342ccaf1bf'
union all
select 'regional_demo_franchise_finance',
       case when finance_books = 0 and not independently_approved and not legal_activation
            then 'CORRECTLY_CLOSED' else 'REVIEW_REQUIRED' end,
       jsonb_build_object('franchise_id', id, 'raw_contract_mode', raw_contract_mode,
                          'activation_mode', activation_mode,
                          'independently_approved', independently_approved,
                          'legal_activation', legal_activation,
                          'finance_books', finance_books)
from franchise_facts
where id = '73378a53-81fd-48fa-8771-7f4e96f9239f'
union all
select 'regional_demo_provider',
       case when p.overall_status = 'PROFILE_INCOMPLETE' then 'AWAITING_QUALIFICATION'
            else 'REVIEW_REQUIRED' end,
       jsonb_build_object('organization_id', p.provider_organization_id,
                          'profile_status', p.overall_status,
                          'services', (select count(*) from public.provider_services s
                                       where s.provider_organization_id = p.provider_organization_id),
                          'quotes', (select count(*) from public.quotes q
                                     where q.provider_organization_id = p.provider_organization_id))
from public.provider_profiles p
where p.provider_organization_id = '4a674429-ba62-499d-826d-fdce9b4b5fb3'
order by control;
