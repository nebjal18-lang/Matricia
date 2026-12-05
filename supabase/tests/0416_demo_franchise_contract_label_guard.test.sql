begin;
select plan(7);

insert into auth.users(
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('a4160000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'franchise416@example.com', 'x', now(),
   '{"matricia_demo":true,"demo_persona":"franchise"}'::jsonb, '{}'::jsonb, now(), now()),
  ('a4160000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'franchise416@matricia.test', 'x', now(),
   '{"matricia_demo":false,"demo_persona":"franchise"}'::jsonb, '{}'::jsonb, now(), now());

select set_config('request.jwt.claim.role', 'service_role', true);

select throws_ok(
  $call$select public.ensure_demo_franchise_persona_v1(
    'a4160000-0000-4000-8000-000000000001',
    'b4160000-0000-4000-8000-000000000001',
    'c4160000-0000-4000-8000-000000000001',
    'd4160000-0000-4000-8000-000000000001',
    'e4160000-0000-4000-8000-000000000001',
    'f4160000-0000-4000-8000-000000000001',
    'a4160000-0000-4000-8000-000000000011',
    'franchise416@example.com', 'Test franchise'
  )$call$,
  '42501', 'DEMO_FRANCHISE_PERSONA_REQUIRED',
  'a real domain cannot be provisioned as a demo franchise'
);

select throws_ok(
  $call$select public.ensure_demo_franchise_persona_v1(
    'a4160000-0000-4000-8000-000000000002',
    'b4160000-0000-4000-8000-000000000002',
    'c4160000-0000-4000-8000-000000000002',
    'd4160000-0000-4000-8000-000000000002',
    'e4160000-0000-4000-8000-000000000002',
    'f4160000-0000-4000-8000-000000000002',
    'a4160000-0000-4000-8000-000000000012',
    'franchise416@matricia.test', 'Test franchise'
  )$call$,
  '42501', 'DEMO_FRANCHISE_PERSONA_REQUIRED',
  'a test address without the server demo marker is denied'
);

select throws_ok(
  $call$select public.ensure_demo_regional_actor_v1(
    'a4160000-0000-4000-8000-000000000001',
    'b4160000-0000-4000-8000-000000000001',
    'c4160000-0000-4000-8000-000000000001',
    'franchise', 'SOUSS', 'A', 'franchise416@example.com', 'Test regional'
  )$call$,
  '42501', 'DEMO_REGIONAL_IDENTITY_MISMATCH',
  'a real domain cannot be provisioned as a regional demo actor'
);

select throws_ok(
  $call$select public.ensure_demo_regional_actor_v1(
    'a4160000-0000-4000-8000-000000000002',
    'b4160000-0000-4000-8000-000000000002',
    'c4160000-0000-4000-8000-000000000002',
    'franchise', 'SOUSS', 'A', 'franchise416@matricia.test', 'Test regional'
  )$call$,
  '42501', 'DEMO_REGIONAL_IDENTITY_MISMATCH',
  'a regional test address without the server demo marker is denied'
);

select is(
  (select count(*)::integer from public.organizations
   where id in ('b4160000-0000-4000-8000-000000000001',
                'b4160000-0000-4000-8000-000000000002')),
  0, 'denied provisioning creates no organization'
);

select ok(
  strpos(pg_get_functiondef(
    'public.ensure_demo_franchise_persona_v1(uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text)'::regprocedure
  ), 'jsonb_build_object(''origin'', ''demo'', ''mode'', ''NON_CONTRACTUAL_DEMO'')') > 0,
  'new global demo mandates are explicitly non contractual'
);

select ok(
  strpos(pg_get_functiondef(
    'public.ensure_demo_franchise_persona_v1(uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text)'::regprocedure
  ), 'jsonb_build_object(''origin'', ''demo'', ''mode'', ''CONTRACTUAL'')') = 0,
  'contractual mode is absent from the demo seed function'
);

select * from finish();
rollback;
