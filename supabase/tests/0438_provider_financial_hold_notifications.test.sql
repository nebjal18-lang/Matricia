begin;
set local search_path=public,extensions;
select plan(18);
grant usage on schema extensions to authenticated,service_role;
-- Plan de correction globale 2.5 : le sous-traitant est averti de la restriction financière et de sa levée.
-- Fixtures synthétiques, rollback final.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('f4380000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','hold-owner-ar@example.invalid','',now(),'{}','{"locale":"ar"}',now(),now()),
('f4380000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','hold-manager-fr@example.invalid','',now(),'{}','{"locale":"fr"}',now(),now()),
('f4380000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','hold-unconfirmed@example.invalid','',null,'{}','{}',now(),now()),
('f4380000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','hold-suspended@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('f4381000-0000-4000-8000-000000000001','TEST ONLY hold notice 1','TEST ONLY hold notice 1','ACTIVE','f4380000-0000-4000-8000-000000000001'),
('f4381000-0000-4000-8000-000000000002','TEST ONLY hold notice 2','TEST ONLY hold notice 2','ACTIVE','f4380000-0000-4000-8000-000000000001');
insert into public.provider_profiles(provider_organization_id,activity_summary,team_size,years_experience,created_by,overall_status)values
('f4381000-0000-4000-8000-000000000001','TEST ONLY hold notice fixture',1,1,'f4380000-0000-4000-8000-000000000001','FINANCIAL_RESTRICTED'),
('f4381000-0000-4000-8000-000000000002','TEST ONLY hold notice fixture',1,1,'f4380000-0000-4000-8000-000000000001','FINANCIAL_RESTRICTED');
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at)values
('f4382000-0000-4000-8000-000000000001','f4381000-0000-4000-8000-000000000001','f4380000-0000-4000-8000-000000000001','ACTIVE',now()),
('f4382000-0000-4000-8000-000000000002','f4381000-0000-4000-8000-000000000001','f4380000-0000-4000-8000-000000000002','ACTIVE',now()),
('f4382000-0000-4000-8000-000000000003','f4381000-0000-4000-8000-000000000001','f4380000-0000-4000-8000-000000000003','ACTIVE',now()),
('f4382000-0000-4000-8000-000000000004','f4381000-0000-4000-8000-000000000001','f4380000-0000-4000-8000-000000000004','SUSPENDED',now());
insert into public.organization_member_roles(membership_id,role_code)values
('f4382000-0000-4000-8000-000000000001','PROVIDER_OWNER'),('f4382000-0000-4000-8000-000000000002','PROVIDER_MANAGER'),
('f4382000-0000-4000-8000-000000000003','PROVIDER_OWNER'),('f4382000-0000-4000-8000-000000000004','PROVIDER_OWNER');
insert into private.provider_overdue_holds_v1(id,provider_organization_id,previous_financial_status,previous_overall_status,correlation_id)values
('f4383000-0000-4000-8000-000000000001','f4381000-0000-4000-8000-000000000001','OK','ACTIVE','f4384000-0000-4000-8000-000000000001'),
('f4383000-0000-4000-8000-000000000002','f4381000-0000-4000-8000-000000000002','OK','ACTIVE','f4384000-0000-4000-8000-000000000002');

-- Droits et modèles.
select ok(not has_function_privilege('authenticated','public.enqueue_provider_financial_hold_notifications_v1(uuid,text,boolean,uuid)','EXECUTE') and not has_function_privilege('anon','public.enqueue_provider_financial_hold_notifications_v1(uuid,text,boolean,uuid)','EXECUTE') and has_function_privilege('service_role','public.enqueue_provider_financial_hold_notifications_v1(uuid,text,boolean,uuid)','EXECUTE'),'only the service role can enqueue hold notifications');
select is((select count(*)::integer from public.notification_template_versions where template_code in('PROVIDER_FINANCIAL_HOLD_APPLIED','PROVIDER_FINANCIAL_HOLD_RELEASED')and status='ACTIVE'and category_code='BILLING_CRITICAL'and mandatory and priority='CRITICAL'and locale in('fr-MA','ar-MA')),4,'both notices exist in French and Arabic as mandatory billing-critical templates');
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
select throws_ok($$select public.enqueue_provider_financial_hold_notifications_v1('f4383000-0000-4000-8000-000000000001','ProviderFinancialHoldAppliedV1',false)$$,'42501','PROVIDER_FINANCIAL_HOLD_NOTIFICATION_DENIED','a signed-in user cannot trigger the notice');
select set_config('request.jwt.claims','{"role":"service_role"}',true);

-- Restriction appliquée.
select is(public.enqueue_provider_financial_hold_notifications_v1('f4383000-0000-4000-8000-000000000001','ProviderFinancialHoldAppliedV1',false,'f4384000-0000-4000-8000-000000000001'),'{"outcome":"NOTIFICATION_ENQUEUED","recipients":2}'::jsonb,'two verified active members of the right roles are notified');
select is((select count(*)::integer from public.notification_instances where source_aggregate_id='f4383000-0000-4000-8000-000000000001'and event_type='ProviderFinancialHoldAppliedV1'),2,'one notification per eligible member');
select is((select locale from public.notification_instances where recipient_user_id='f4380000-0000-4000-8000-000000000001'and event_type='ProviderFinancialHoldAppliedV1'),'ar-MA','the Arabic-speaking owner gets the Arabic notice');
select is((select locale from public.notification_instances where recipient_user_id='f4380000-0000-4000-8000-000000000002'and event_type='ProviderFinancialHoldAppliedV1'),'fr-MA','the French-speaking manager gets the French notice');
select is((select count(*)::integer from public.notification_instances where recipient_user_id in('f4380000-0000-4000-8000-000000000003','f4380000-0000-4000-8000-000000000004')),0,'an unconfirmed address and a suspended member receive nothing');
select ok((select bool_and(mandatory and cta_path like'/%/sous-traitant/facturation/factures-matricia?organizationId=f4381000-0000-4000-8000-000000000001')from public.notification_instances where event_type='ProviderFinancialHoldAppliedV1'),'the notice is mandatory and points to the Matricia invoices');
select is((select count(*)::integer from public.notification_deliveries d join public.notification_instances n on n.id=d.notification_id where n.event_type='ProviderFinancialHoldAppliedV1'and d.channel='EMAIL'and d.status='PENDING'),2,'the email is queued even without an email preference');
select is(public.enqueue_provider_financial_hold_notifications_v1('f4383000-0000-4000-8000-000000000001','ProviderFinancialHoldAppliedV1',false,'f4384000-0000-4000-8000-000000000009'),'{"outcome":"NOTIFICATION_ENQUEUED","recipients":2}'::jsonb,'a replayed event answers the same way');
select is((select count(*)::integer from public.notification_instances where source_aggregate_id='f4383000-0000-4000-8000-000000000001'and event_type='ProviderFinancialHoldAppliedV1'),2,'a replayed event sends nothing twice');

-- Levée.
select throws_ok($$select public.enqueue_provider_financial_hold_notifications_v1('f4383000-0000-4000-8000-000000000001','ProviderFinancialHoldReleasedV1',false)$$,'55000','PROVIDER_FINANCIAL_HOLD_STATE_INVALID','a release notice needs a released hold');
update private.provider_overdue_holds_v1 set released_at=clock_timestamp()where id='f4383000-0000-4000-8000-000000000001';
select is(public.enqueue_provider_financial_hold_notifications_v1('f4383000-0000-4000-8000-000000000001','ProviderFinancialHoldReleasedV1',true),'{"outcome":"NOTIFICATION_SKIPPED_HUMAN_RESTRICTION_KEPT"}'::jsonb,'no release notice while a human restriction remains');
select is(public.enqueue_provider_financial_hold_notifications_v1('f4383000-0000-4000-8000-000000000001','ProviderFinancialHoldReleasedV1',false),'{"outcome":"NOTIFICATION_ENQUEUED","recipients":2}'::jsonb,'members are told when the balance is settled');

-- Cas limites.
select is(public.enqueue_provider_financial_hold_notifications_v1('f4383000-0000-4000-8000-000000000002','ProviderFinancialHoldAppliedV1',false),'{"outcome":"NOTIFICATION_NO_RECIPIENT"}'::jsonb,'a provider without an eligible member is acknowledged, not retried forever');
select throws_ok($$select public.enqueue_provider_financial_hold_notifications_v1('f4383000-0000-4000-8000-000000000001','OtherEventV1',false)$$,'22023','PROVIDER_FINANCIAL_HOLD_EVENT_INVALID','an unknown event is refused');
select throws_ok($$select public.enqueue_provider_financial_hold_notifications_v1('f4383000-0000-4000-8000-0000000000ff','ProviderFinancialHoldAppliedV1',false)$$,'P0002','PROVIDER_FINANCIAL_HOLD_NOT_FOUND','an unknown hold is refused');
select * from finish();
rollback;
