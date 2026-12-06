begin;
select plan(16);

select has_function('public','save_public_domain_diagnostic_intake',array['uuid','jsonb','text','text','uuid'],'domain save contract exists');
select ok(has_function_privilege('authenticated','public.save_public_domain_diagnostic_intake(uuid,jsonb,text,text,uuid)','EXECUTE'),'authenticated may invoke the guarded domain contract');
select ok(not has_function_privilege('anon','public.save_public_domain_diagnostic_intake(uuid,jsonb,text,text,uuid)','EXECUTE'),'anonymous cannot persist a domain intake');
select ok(not has_function_privilege('authenticated','private.prioritize_public_domain_diagnostic_v2(text,text,jsonb)','EXECUTE'),'priority policy is not callable by clients');
select ok(pg_get_functiondef('public.save_public_domain_diagnostic_intake(uuid,jsonb,text,text,uuid)'::regprocedure) like '%has_org_role%','domain save checks the client role');
select ok(pg_get_functiondef('public.save_public_domain_diagnostic_intake(uuid,jsonb,text,text,uuid)'::regprocedure) like '%pg_advisory_xact_lock%' and pg_get_functiondef('public.save_public_domain_diagnostic_intake(uuid,jsonb,text,text,uuid)'::regprocedure) like '%content_hash%','domain save is idempotent and locked');
select ok(pg_get_functiondef('public.save_public_domain_diagnostic_intake(uuid,jsonb,text,text,uuid)'::regprocedure) like '%audit_events%' and pg_get_functiondef('public.save_public_domain_diagnostic_intake(uuid,jsonb,text,text,uuid)'::regprocedure) like '%event_outbox%','domain save emits audit and outbox records');
select policies_are('public','public_diagnostic_intakes',array['public_diagnostic_intakes_client_read'],'tenant read policy unchanged');
select has_trigger('public','public_diagnostic_promotions','public_diagnostic_promotions_projection_guard','V2 intakes cannot be promoted with the V1 score');

-- Priority policy mirrors apps/web diagnostic-priorities.ts.
select is(
  (select jsonb_agg(value->>'code') from jsonb_array_elements(private.prioritize_public_domain_diagnostic_v2('digital','small','{"owner":"NO","kpi":"PARTIAL","risks":"NO","tools":"PARTIAL","incidents":"YES","documentation":"NO","skills":"NO"}'::jsonb))),
  '["owner","risks","incidents"]'::jsonb,
  'top 3 by severity then question order');
select is(
  private.prioritize_public_domain_diagnostic_v2('digital','small','{"owner":"NO"}'::jsonb)->0->>'anomaly_code',
  'ANOM-IT-BASE-OWNER',
  'priority carries the catalogue anomaly code');
select is(
  private.prioritize_public_domain_diagnostic_v2('team','solo','{"owner":"NO"}'::jsonb)->0->>'severity',
  'medium',
  'solo team lowers owner severity');
select is(
  private.prioritize_public_domain_diagnostic_v2('team','large','{"kpi":"PARTIAL"}'::jsonb)->0->>'severity',
  'medium',
  'large team raises kpi severity');
select is(
  private.prioritize_public_domain_diagnostic_v2('customers','small','{"tools":"NO"}'::jsonb)->0->>'library',
  'COM',
  'grouped domain routes tools to the secondary library');
select is(
  private.prioritize_public_domain_diagnostic_v2('quality','small','{"owner":"UNKNOWN","tools":"UNKNOWN"}'::jsonb)->0->>'code',
  'verify',
  'unknown answers produce a verification priority');
select is(
  private.prioritize_public_domain_diagnostic_v2('quality','small','{"owner":"YES","kpi":"YES","risks":"YES","tools":"YES","incidents":"NO"}'::jsonb),
  '[]'::jsonb,
  'healthy answers produce no priority');

select * from finish();
rollback;
