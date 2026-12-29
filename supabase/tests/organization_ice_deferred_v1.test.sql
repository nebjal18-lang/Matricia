begin;
set local search_path=public,extensions,private;
select no_plan();
grant usage on schema extensions to authenticated;
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select('a9270000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','ice927-'||i||'@example.invalid','',now(),'{}','{}',now(),now()from generate_series(1,3)i;
set local role authenticated;

-- Owner 1 creates an organization without ICE.
select set_config('request.jwt.claims','{"sub":"a9270000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('test.noice927',public.create_or_request_organization('Entreprise sans ICE 927','Sans ICE 927','','CLIENT_OWNER','ice927-create-empty')::text,true);
select is(current_setting('test.noice927')::jsonb->>'outcome','ORGANIZATION_CREATED','an organization can be created without ICE');
select is(public.create_or_request_organization('Entreprise sans ICE 927','Sans ICE 927','','CLIENT_OWNER','ice927-create-empty'),current_setting('test.noice927')::jsonb,'creation without ICE is idempotent');
select throws_ok($$select public.create_or_request_organization('Entreprise ICE court','ICE court','12','CLIENT_OWNER','ice927-create-short')$$,'22023','INVALID_ICE','a given ICE is still validated');
reset role;
select is((select count(*)::integer from public.organization_identifiers where organization_id=(current_setting('test.noice927')::jsonb->>'organization_id')::uuid and identifier_type='ICE'),0,'no ICE identifier is stored');
select is((select count(*)::integer from public.organization_member_roles r join public.organization_memberships m on m.id=r.membership_id where m.organization_id=(current_setting('test.noice927')::jsonb->>'organization_id')::uuid and m.user_id='a9270000-0000-4000-8000-000000000001'and r.role_code='CLIENT_OWNER'),1,'creator becomes owner');
set local role authenticated;

-- Owner 2 creates an organization with an ICE.
select set_config('request.jwt.claims','{"sub":"a9270000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select set_config('test.withice927',public.create_or_request_organization('Entreprise avec ICE 927','Avec ICE 927','927000000000001','CLIENT_OWNER','ice927-create-with')->>'organization_id',true);

-- Outsider cannot register an ICE on organization 1.
select set_config('request.jwt.claims','{"sub":"a9270000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);
select throws_ok(format('select public.register_organization_ice_v1(%L,%L)',current_setting('test.noice927')::jsonb->>'organization_id','927000000000002'),'42501','FORBIDDEN','a non-member cannot register an ICE');

-- Owner 1 registers an ICE later.
select set_config('request.jwt.claims','{"sub":"a9270000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok(format('select public.register_organization_ice_v1(%L,%L)',current_setting('test.noice927')::jsonb->>'organization_id','927000000000001'),'23505','ORGANIZATION_ICE_ALREADY_EXISTS','an ICE held by another organization is refused');
select is(public.register_organization_ice_v1((current_setting('test.noice927')::jsonb->>'organization_id')::uuid,'927 000 000 000 002')->>'outcome','ICE_REGISTERED','the owner registers the ICE later');
select is(public.register_organization_ice_v1((current_setting('test.noice927')::jsonb->>'organization_id')::uuid,'927000000000002')->>'outcome','ICE_ALREADY_REGISTERED','registering the same ICE again is idempotent');
select throws_ok(format('select public.register_organization_ice_v1(%L,%L)',current_setting('test.noice927')::jsonb->>'organization_id','927000000000003'),'55000','ICE_CHANGE_REQUIRES_REVIEW','changing a registered ICE goes through review');
reset role;
select is((select verification_status::text from public.organization_identifiers where organization_id=(current_setting('test.noice927')::jsonb->>'organization_id')::uuid and identifier_type='ICE'and is_active),'PENDING','the registered ICE waits for verification');
select is((select count(*)::integer from public.audit_events where action='organization.ice.registered'and resource_id=current_setting('test.noice927')::jsonb->>'organization_id'),1,'one audit event for the registration');
select is((select count(*)::integer from public.event_outbox where event_type='OrganizationIceRegisteredV1'and aggregate_id=current_setting('test.noice927')::jsonb->>'organization_id'),1,'one outbox event for the registration');
select*from finish();rollback;
