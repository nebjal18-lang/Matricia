begin;
set local search_path=public,extensions;
select plan(6);
-- pgTAP lives in the extensions schema; the role switches below must still reach it (rolled back).
grant usage on schema extensions to anon,authenticated;
grant execute on all functions in schema extensions to anon,authenticated;

select is(
  (select coalesce(string_agg(r||':'||c.relname, ', ' order by c.relname, r), '')
     from unnest(array['anon','authenticated']) r
     cross join pg_class c
     join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind in ('r','p')
      and (has_table_privilege(r,c.oid,'INSERT') or has_table_privilege(r,c.oid,'UPDATE')
        or has_table_privilege(r,c.oid,'DELETE') or has_table_privilege(r,c.oid,'TRUNCATE'))),
  '', 'no public table grants a direct write or truncate to a runtime role');

select is(
  (select coalesce(string_agg(p.oid::regprocedure::text, ', '), '')
     from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.proname in ('capture_verified_baseline','record_verified_savings','calculate_recommendation_roi',
        'register_referral_conversion','record_referral_touchpoint','decide_catalog_change')
      and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))),
  '', 'base commands that skip a control are closed to runtime roles');

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.proname in ('capture_client_baseline_with_document_v1','record_client_savings_with_document_v1',
        'calculate_client_roi_with_document_v1','claim_client_referral_v1','decide_catalog_editorial_review')
      and p.prosecdef and has_function_privilege('authenticated',p.oid,'EXECUTE')),
  5, 'the controlled commands stay available and run with their owner rights');

select is(
  (select coalesce(string_agg(grantee||':'||table_name||'.'||column_name||':'||privilege_type, ', ' order by grantee, table_name, column_name, privilege_type), '')
     from information_schema.column_privileges c
    where table_schema='public' and grantee in ('anon','authenticated') and privilege_type in ('INSERT','UPDATE')
      and not has_table_privilege(grantee, format('public.%I',table_name), privilege_type)),
  'authenticated:user_profiles.display_name:UPDATE, authenticated:user_profiles.preferred_locale:UPDATE',
  'the only column-level write is a user updating their own display name and language');

set local role anon;
select throws_ok('truncate public.platform_parameter_versions','42501',null,'a visitor cannot empty the platform parameters');
reset role;
set local role authenticated;
select throws_ok('truncate public.credit_promotion_versions','42501',null,'a signed-in user cannot empty the credit promotions');
reset role;

select * from finish();
rollback;
