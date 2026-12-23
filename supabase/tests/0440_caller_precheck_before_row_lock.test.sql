begin;
set local search_path=public,extensions;
select plan(58);
-- Plan de correction globale 1.5 (S4) : dix-neuf fonctions SECURITY DEFINER vérifient l'appelant avant
-- de prendre le verrou de ligne (migration 20261216114000). Contrôle structurel sur le catalogue : le
-- contrôle rejoué précède le premier FOR UPDATE, la fonction n'a pas changé de nature ni de droits.
create temp table s4_fns on commit drop as
select fn, p.prosrc, p.prosecdef, p.proconfig
from unnest(array[
  'public.accept_delivery_version_v1(uuid,integer,jsonb,text,uuid)',
  'public.acknowledge_my_dsr_response_v1(uuid,uuid,text)',
  'public.acknowledge_my_dsr_restriction_v1(uuid,uuid,text)',
  'public.cancel_dsr_redacted_file_upload_v1(uuid,text)',
  'public.confirm_my_dsr_scope_v1(uuid,text[],text)',
  'public.confirm_my_processing_restriction_scope_v1(uuid,text,text[],text)',
  'public.confirm_provider_receipt_declaration_v1(uuid,boolean,text)',
  'public.create_quote_revision(uuid,jsonb,text,text,uuid)',
  'public.create_service_request_from_opportunity(uuid,jsonb,text,uuid)',
  'public.decide_provider_closing_policy_v1(uuid,boolean,text)',
  'public.dispute_provider_billing_line_v1(uuid,uuid,text)',
  'public.issue_provider_credit_note(uuid,text,date,bigint,bigint,text,text,uuid)',
  'public.open_franchise_network_invitation_v1(uuid,text)',
  'public.open_mission_dispute(uuid,text,text,text,jsonb,jsonb,text,uuid)',
  'public.open_provider_client_invitation_v1(uuid,text)',
  'public.reopen_provider_quote_for_identity_review_v1(uuid,uuid,text,text,uuid)',
  'public.resolve_provider_billing_line_v1(uuid,boolean,text)',
  'public.retry_dsr_redacted_file_scan_v1(uuid,uuid,text)',
  'public.revoke_admin_support_access_v1(uuid,text)'
]::regprocedure[]) as f(fn) join pg_proc p on p.oid=f.fn;
select is((select count(*)::int from s4_fns),19,'les 19 fonctions visées existent');
select ok(length(prosrc)-length(replace(prosrc,'caller pre-check (audit S4',''))=length('caller pre-check (audit S4'),fn::text||' : un seul contrôle préalable') from s4_fns order by fn::text;
select ok(position('caller pre-check (audit S4' in prosrc)<position('for update' in lower(prosrc)),fn::text||' : le contrôle précède le verrou') from s4_fns order by fn::text;
select ok(prosecdef and exists(select 1 from unnest(proconfig) c where c like 'search_path=%') and has_function_privilege('authenticated',fn,'execute')=(fn::oid<>'public.open_mission_dispute(uuid,text,text,text,jsonb,jsonb,text,uuid)'::regprocedure::oid) and not has_function_privilege('anon',fn,'execute'),fn::text||' : SECURITY DEFINER, search_path fixé, authenticated oui (open_mission_dispute fermée en direct depuis 20261223100000), anon non') from s4_fns order by fn::text;
select * from finish();
rollback;
