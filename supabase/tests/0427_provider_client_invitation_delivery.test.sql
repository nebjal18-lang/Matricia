begin;
set local search_path=public,private,extensions;
select plan(15);

-- Provider owner (1), invited client owner (2), another signed-in user (3).
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
select ('fc427000-0000-4000-8000-00000000000'||n)::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','pci-'||n||'-427@example.invalid','',now(),'{}','{}',now(),now(),'','','',''
from generate_series(1,3) n;
insert into public.organizations(id,legal_name,display_name,status,created_by) values
 ('fc427100-0000-4000-8000-000000000001','PCI427 Prestataire','PCI427 Prestataire','ACTIVE','fc427000-0000-4000-8000-000000000001'),
 ('fc427100-0000-4000-8000-000000000002','PCI427 Client','PCI427 Client','ACTIVE','fc427000-0000-4000-8000-000000000002');
insert into public.organization_memberships(id,organization_id,user_id,status) values
 ('fc427200-0000-4000-8000-000000000001','fc427100-0000-4000-8000-000000000001','fc427000-0000-4000-8000-000000000001','ACTIVE'),
 ('fc427200-0000-4000-8000-000000000002','fc427100-0000-4000-8000-000000000002','fc427000-0000-4000-8000-000000000002','ACTIVE');
insert into public.organization_member_roles(membership_id,role_code) values
 ('fc427200-0000-4000-8000-000000000001','PROVIDER_OWNER'),('fc427200-0000-4000-8000-000000000002','CLIENT_OWNER');

create function pg_temp.act_as(p_user text,p_aal text default 'aal2') returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal',p_aal)::text,true);
$$;

select ok(not has_function_privilege('authenticated','public.load_provider_client_invitation_delivery_v1(bigint,uuid)','EXECUTE'),'only the service role loads deliveries');
select ok(has_function_privilege('authenticated','public.open_provider_client_invitation_v1(uuid,text)','EXECUTE'),'signed-in recipients can open an invitation');

select pg_temp.act_as('fc427000-0000-4000-8000-000000000001','aal1');
select throws_ok($$select public.invite_provider_client_v1('fc427100-0000-4000-8000-000000000001','fc427300-0000-4000-8000-000000000001','pci-2-427@example.invalid','fr',repeat('e',64),'pci427-key-aal1')$$,'42501','PROVIDER_CLIENT_INVITATION_MFA_REQUIRED','inviting requires MFA');
select pg_temp.act_as('fc427000-0000-4000-8000-000000000001');
select is(public.invite_provider_client_v1('fc427100-0000-4000-8000-000000000001','fc427300-0000-4000-8000-000000000001','pci-2-427@example.invalid','ar',repeat('e',64),'pci427-key-invite')->>'outcome','PROVIDER_CLIENT_INVITATION_QUEUED','the provider queues an invitation');
select set_config('test.outbox',(select id::text from public.event_outbox where event_type='ProviderClientInvitationQueuedV1' and aggregate_id='fc427300-0000-4000-8000-000000000001'),true);

-- Worker side (service role context).
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select is(public.load_provider_client_invitation_delivery_v1(current_setting('test.outbox')::bigint,'fc427300-0000-4000-8000-000000000001')->>'outcome','READY','the worker loads a ready delivery');
select is(public.load_provider_client_invitation_delivery_v1(current_setting('test.outbox')::bigint,'fc427300-0000-4000-8000-000000000001')->>'provider_name','PCI427 Prestataire','the email names the inviting provider');
select throws_ok($$select public.load_provider_client_invitation_delivery_v1(current_setting('test.outbox')::bigint,'fc427300-0000-4000-8000-000000000009')$$,'42501','PROVIDER_CLIENT_EVENT_MISMATCH','an event cannot load another invitation');
select is(public.complete_provider_client_invitation_delivery_v1(current_setting('test.outbox')::bigint,'fc427300-0000-4000-8000-000000000001','msg-427','EXTERNAL')->>'outcome','PROVIDER_CLIENT_INVITATION_SENT','the send is recorded');
select is(public.complete_provider_client_invitation_delivery_v1(current_setting('test.outbox')::bigint,'fc427300-0000-4000-8000-000000000001','msg-427','EXTERNAL')->>'outcome','PROVIDER_CLIENT_INVITATION_SENT','recording the send is idempotent');
select is(public.load_provider_client_invitation_delivery_v1(current_setting('test.outbox')::bigint,'fc427300-0000-4000-8000-000000000001')->>'outcome','ALREADY_SENT','a replayed event does not send twice');

-- Recipient side.
select pg_temp.act_as('fc427000-0000-4000-8000-000000000003');
select throws_ok($$select public.open_provider_client_invitation_v1('fc427300-0000-4000-8000-000000000001',repeat('e',64))$$,'42501','PROVIDER_CLIENT_RECIPIENT_DENIED','another signed-in user cannot open it');
select pg_temp.act_as('fc427000-0000-4000-8000-000000000002');
select is(public.open_provider_client_invitation_v1('fc427300-0000-4000-8000-000000000001',repeat('e',64))->'organizations'->0->>'name','PCI427 Client','the invited address sees its client organizations');
select is(public.accept_provider_client_invitation_v1('fc427300-0000-4000-8000-000000000001',repeat('e',64),'fc427100-0000-4000-8000-000000000002','pci427-key-accept')->>'outcome','PROVIDER_CLIENT_REFERRAL_REGISTERED','the client accepts');
select is((select provider_organization_id from public.provider_client_referrals where client_organization_id='fc427100-0000-4000-8000-000000000002'),'fc427100-0000-4000-8000-000000000001'::uuid,'the attribution is recorded');
select is((select count(*) from public.event_outbox where event_type='ProviderClientReferralRegisteredV1' and aggregate_id='fc427300-0000-4000-8000-000000000001'),1::bigint,'the acceptance emits one outbox event');

select * from finish();
rollback;
