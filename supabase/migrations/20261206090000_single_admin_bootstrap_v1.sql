-- Single-administrator bootstrap for governed four-eyes decisions.
-- While the platform has exactly one finance governor (FINANCE_MANAGER, SUPER_ADMIN or
-- MATRICIA_ADMIN), that governor may explicitly enable a time-boxed bootstrap (1 to 30 days,
-- AAL2, written reason). During it, the governor may approve their own subscription offers,
-- benefit execution policies and box terms. Every such self-approval is audited. The mode
-- stops by itself as soon as a second governor exists, when it expires, or when revoked.
begin;

create table private.single_admin_bootstrap_v1(
 id uuid primary key default extensions.gen_random_uuid(),
 enabled_by uuid not null references auth.users(id),
 reason text not null check(length(btrim(reason)) between 10 and 2000),
 enabled_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null,
 revoked_at timestamptz,
 revoked_by uuid references auth.users(id),
 revoke_reason text check(revoke_reason is null or length(btrim(revoke_reason)) between 10 and 2000),
 check(expires_at>enabled_at and expires_at<=enabled_at+interval '30 days'),
 check((revoked_at is null)=(revoked_by is null and revoke_reason is null))
);
create unique index single_admin_bootstrap_v1_one_open on private.single_admin_bootstrap_v1((true)) where revoked_at is null;
alter table private.single_admin_bootstrap_v1 enable row level security;
revoke all on table private.single_admin_bootstrap_v1 from public,anon,authenticated,service_role;

create function private.platform_governor_count_v1()returns integer language sql stable security definer set search_path=pg_catalog,public as $$
 select count(distinct r.user_id)::integer from public.platform_user_roles r join auth.users u on u.id=r.user_id
 where r.role_code in('FINANCE_MANAGER','SUPER_ADMIN','MATRICIA_ADMIN') and r.revoked_at is null
  and u.deleted_at is null and(u.banned_until is null or u.banned_until<=statement_timestamp())
$$;
revoke all on function private.platform_governor_count_v1() from public,anon,authenticated,service_role;

-- Active only for its governor, before expiry, unrevoked, with AAL2 and while no second governor exists.
create function private.single_admin_bootstrap_active_v1(p_actor uuid)returns boolean language sql stable security definer set search_path=pg_catalog,private as $$
 select p_actor is not null and coalesce(auth.jwt()->>'aal','')='aal2'
  and private.has_platform_role(array['FINANCE_MANAGER','SUPER_ADMIN','MATRICIA_ADMIN'],p_actor)
  and private.platform_governor_count_v1()=1
  and exists(select 1 from private.single_admin_bootstrap_v1 b where b.enabled_by=p_actor and b.revoked_at is null and b.expires_at>clock_timestamp())
$$;
revoke all on function private.single_admin_bootstrap_active_v1(uuid) from public,anon,authenticated,service_role;

-- Raises p_error when the actor authored the content, unless the bootstrap is active; a
-- bootstrap self-approval is recorded in the audit trail and the outbox.
create function private.assert_independent_review_v1(p_authors uuid[],p_actor uuid,p_error text,p_resource_type text,p_resource_id text)returns void language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare b uuid;correlation uuid:=extensions.gen_random_uuid();
begin
 if p_actor is null then raise exception using message=p_error,errcode='42501';end if;
 if not(p_actor=any(coalesce(p_authors,'{}'::uuid[])))then return;end if;
 if not private.single_admin_bootstrap_active_v1(p_actor)then raise exception using message=p_error,errcode='42501';end if;
 select id into b from private.single_admin_bootstrap_v1 where enabled_by=p_actor and revoked_at is null order by enabled_at desc limit 1;
 insert into public.audit_events(actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(p_actor,'USER','governance.single_admin_bootstrap.self_approval',p_resource_type,p_resource_id,correlation,jsonb_build_object('bootstrap_id',b,'control',p_error),repeat('0',64));
 insert into public.event_outbox(aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values('governance_bootstrap',b::text,'SingleAdminBootstrapSelfApprovalV1',correlation,jsonb_build_object('bootstrap_id',b,'resource_type',p_resource_type,'resource_id',p_resource_id,'control',p_error),'single_admin_bootstrap.self_approval:'||p_resource_type||':'||p_resource_id);
end$$;
revoke all on function private.assert_independent_review_v1(uuid[],uuid,text,text,text) from public,anon,authenticated,service_role;

create function public.enable_single_admin_bootstrap_v1(p_days integer,p_reason text,p_idempotency_key text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare a uuid:=auth.uid();h text;result jsonb;b private.single_admin_bootstrap_v1%rowtype;correlation uuid:=extensions.gen_random_uuid();
begin
 if not private.subscription_plan_governor_v1(a) then raise exception 'SINGLE_ADMIN_BOOTSTRAP_DENIED' using errcode='42501';end if;
 if p_days is null or p_days not between 1 and 30 or length(btrim(coalesce(p_reason,''))) not between 10 and 2000 then
  raise exception 'SINGLE_ADMIN_BOOTSTRAP_INVALID' using errcode='22023';end if;
 h:=private.canonical_request_hash(jsonb_build_object('days',p_days,'reason',btrim(p_reason)));
 result:=private.begin_admin_command('governance.single_admin_bootstrap.enable',p_idempotency_key,h,a);if result is not null then return result;end if;
 perform pg_advisory_xact_lock(hashtextextended('single-admin-bootstrap',0));
 if private.platform_governor_count_v1()<>1 then raise exception 'SINGLE_ADMIN_BOOTSTRAP_SECOND_ADMIN_EXISTS' using errcode='55000';end if;
 update private.single_admin_bootstrap_v1 set revoked_at=clock_timestamp(),revoked_by=a,revoke_reason='Remplacé par une nouvelle activation expirée ou close'
  where revoked_at is null and expires_at<=clock_timestamp();
 if exists(select 1 from private.single_admin_bootstrap_v1 where revoked_at is null)then raise exception 'SINGLE_ADMIN_BOOTSTRAP_ALREADY_ACTIVE' using errcode='55000';end if;
 insert into private.single_admin_bootstrap_v1(enabled_by,reason,expires_at)values(a,btrim(p_reason),clock_timestamp()+make_interval(days=>p_days))returning * into b;
 result:=jsonb_build_object('outcome','SINGLE_ADMIN_BOOTSTRAP_ENABLED','bootstrap_id',b.id,'expires_at',b.expires_at);
 insert into public.audit_events(actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(a,'USER','governance.single_admin_bootstrap.enabled','single_admin_bootstrap',b.id::text,correlation,jsonb_build_object('days',p_days,'reason',b.reason,'expires_at',b.expires_at),repeat('0',64));
 insert into public.event_outbox(aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values('governance_bootstrap',b.id::text,'SingleAdminBootstrapEnabledV1',correlation,result,'single_admin_bootstrap.enabled:'||b.id::text);
 perform private.finish_admin_command('governance.single_admin_bootstrap.enable',p_idempotency_key,a,result);return result;
end$$;

create function public.revoke_single_admin_bootstrap_v1(p_reason text,p_idempotency_key text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare a uuid:=auth.uid();h text;result jsonb;b private.single_admin_bootstrap_v1%rowtype;correlation uuid:=extensions.gen_random_uuid();
begin
 if not private.subscription_plan_governor_v1(a) then raise exception 'SINGLE_ADMIN_BOOTSTRAP_DENIED' using errcode='42501';end if;
 if length(btrim(coalesce(p_reason,''))) not between 10 and 2000 then raise exception 'SINGLE_ADMIN_BOOTSTRAP_INVALID' using errcode='22023';end if;
 h:=private.canonical_request_hash(jsonb_build_object('reason',btrim(p_reason)));
 result:=private.begin_admin_command('governance.single_admin_bootstrap.revoke',p_idempotency_key,h,a);if result is not null then return result;end if;
 update private.single_admin_bootstrap_v1 set revoked_at=clock_timestamp(),revoked_by=a,revoke_reason=btrim(p_reason) where revoked_at is null returning * into b;
 if b.id is null then raise exception 'SINGLE_ADMIN_BOOTSTRAP_NOT_ACTIVE' using errcode='55000';end if;
 result:=jsonb_build_object('outcome','SINGLE_ADMIN_BOOTSTRAP_REVOKED','bootstrap_id',b.id);
 insert into public.audit_events(actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(a,'USER','governance.single_admin_bootstrap.revoked','single_admin_bootstrap',b.id::text,correlation,jsonb_build_object('reason',b.revoke_reason),repeat('0',64));
 insert into public.event_outbox(aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values('governance_bootstrap',b.id::text,'SingleAdminBootstrapRevokedV1',correlation,result,'single_admin_bootstrap.revoked:'||b.id::text);
 perform private.finish_admin_command('governance.single_admin_bootstrap.revoke',p_idempotency_key,a,result);return result;
end$$;

create function public.get_single_admin_bootstrap_v1()returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare a uuid:=auth.uid();b private.single_admin_bootstrap_v1%rowtype;governors integer;
begin
 if not private.subscription_plan_governor_v1(a) then raise exception 'SINGLE_ADMIN_BOOTSTRAP_DENIED' using errcode='42501';end if;
 governors:=private.platform_governor_count_v1();
 select * into b from private.single_admin_bootstrap_v1 where revoked_at is null order by enabled_at desc limit 1;
 return jsonb_build_object('governor_count',governors,'eligible',governors=1,
  'active',b.id is not null and b.expires_at>clock_timestamp() and governors=1 and b.enabled_by=a,
  'bootstrap',case when b.id is null then null else jsonb_build_object('id',b.id,'enabled_at',b.enabled_at,'expires_at',b.expires_at,'reason',b.reason,'mine',b.enabled_by=a)end);
end$$;

revoke all on function public.enable_single_admin_bootstrap_v1(integer,text,text),public.revoke_single_admin_bootstrap_v1(text,text),public.get_single_admin_bootstrap_v1() from public,anon,authenticated,service_role;
grant execute on function public.enable_single_admin_bootstrap_v1(integer,text,text),public.revoke_single_admin_bootstrap_v1(text,text),public.get_single_admin_bootstrap_v1() to authenticated;

-- The three governed decisions keep their bodies; only the self-approval check changes.
CREATE OR REPLACE FUNCTION public.decide_subscription_plan_version_v1(p_proposal_id uuid, p_expected_hash text, p_approve boolean, p_reason text, p_idempotency_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
declare a uuid:=auth.uid();h text;result jsonb;p private.subscription_plan_proposals_v1%rowtype;target_plan_id uuid;previous_version_id uuid;next_version integer;version_id uuid;version_hash text;correlation uuid:=extensions.gen_random_uuid();
begin
 if not private.subscription_plan_governor_v1(a) then raise exception 'SUBSCRIPTION_PLAN_GOVERNANCE_DENIED' using errcode='42501';end if;
 if p_approve is null or length(btrim(coalesce(p_reason,''))) not between 10 and 2000 then raise exception 'SUBSCRIPTION_PLAN_DECISION_INVALID' using errcode='22023';end if;
 h:=private.canonical_request_hash(jsonb_build_object('id',p_proposal_id,'hash',p_expected_hash,'approve',p_approve,'reason',p_reason));
 result:=private.begin_admin_command('subscription_plan.decide',p_idempotency_key,h,a);if result is not null then return result;end if;
 select * into p from private.subscription_plan_proposals_v1 where id=p_proposal_id;
 if p.id is null or p.content_hash is distinct from p_expected_hash then raise exception 'SUBSCRIPTION_PLAN_PROPOSAL_STALE' using errcode='PT409';end if;
 perform pg_advisory_xact_lock(hashtextextended('subscription-plan:'||p.plan_code,0));
 select * into p from private.subscription_plan_proposals_v1 where id=p_proposal_id for update;
 if p.status<>'DRAFT' then raise exception 'SUBSCRIPTION_PLAN_PROPOSAL_STALE' using errcode='PT409';end if;
 perform private.assert_independent_review_v1(array[p.created_by],a,'SUBSCRIPTION_PLAN_INDEPENDENT_REVIEW_REQUIRED','subscription_plan_proposal',p.id::text);
 if p_approve then
  -- The new price applies from its publication day, never retroactively.
  if p.valid_from>current_date then raise exception 'SUBSCRIPTION_PLAN_NOT_YET_EFFECTIVE' using errcode='55000';end if;
  select id into target_plan_id from public.subscription_plans where code=p.plan_code for update;
  if target_plan_id is null then insert into public.subscription_plans(code,status,created_by) values(p.plan_code,'ACTIVE',p.created_by) returning id into target_plan_id;
  else update public.subscription_plans set status='ACTIVE' where id=target_plan_id and status<>'ACTIVE';end if;
  -- One active version per offer: a previous version may be retired only if it was never used.
  select id into previous_version_id from public.subscription_plan_versions where subscription_plan_versions.plan_id=target_plan_id and status='ACTIVE' for update;
  if previous_version_id is not null then
   if private.subscription_plan_version_in_use_v1(previous_version_id) then raise exception 'SUBSCRIPTION_PLAN_VERSION_IN_USE' using errcode='55000';end if;
   perform set_config('matricia.plan_version_retirement','on',true);
   update public.subscription_plan_versions set status='RETIRED',valid_to=greatest(valid_from,current_date) where id=previous_version_id;
   perform set_config('matricia.plan_version_retirement','off',true);
  end if;
  select coalesce(max(version),0)+1 into next_version from public.subscription_plan_versions where subscription_plan_versions.plan_id=target_plan_id;
  version_hash:=encode(extensions.digest(convert_to(jsonb_build_object('plan_code',p.plan_code,'version',next_version,'currency',p.currency,'monthly_price_minor',p.monthly_price_minor::text,'annual_price_minor',p.annual_price_minor::text,'monthly_credit_grant',p.monthly_credit_grant::text,'core_allocation_basis_points',p.core_allocation_basis_points,'valid_from',current_date,'proposal_id',p.id)::text,'UTF8'),'sha256'),'hex');
  insert into public.subscription_plan_versions(plan_id,version,status,currency,monthly_price_minor,annual_price_minor,monthly_credit_grant,core_allocation_basis_points,benefit_pool_allocation_basis_points,limits_snapshot,valid_from,content_hash,created_by)
  values(target_plan_id,next_version,'ACTIVE',p.currency,p.monthly_price_minor,p.annual_price_minor,p.monthly_credit_grant,p.core_allocation_basis_points,10000-p.core_allocation_basis_points,'{}'::jsonb,current_date,version_hash,p.created_by) returning id into version_id;
  update private.subscription_plan_proposals_v1 set status='PUBLISHED',decided_by=a,decided_at=clock_timestamp(),decision_reason=btrim(p_reason),published_version_id=version_id where id=p.id;
  result:=jsonb_build_object('outcome','SUBSCRIPTION_PLAN_PUBLISHED','proposal_id',p.id,'plan_version_id',version_id,'version',next_version,'retired_version_id',previous_version_id);
 else
  update private.subscription_plan_proposals_v1 set status='REJECTED',decided_by=a,decided_at=clock_timestamp(),decision_reason=btrim(p_reason) where id=p.id;
  result:=jsonb_build_object('outcome','SUBSCRIPTION_PLAN_REJECTED','proposal_id',p.id);
 end if;
 insert into public.audit_events(actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(a,'USER',case when p_approve then 'subscription_plan.published' else 'subscription_plan.rejected' end,'subscription_plan_proposal',p.id::text,correlation,jsonb_build_object('plan_code',p.plan_code,'content_hash',p.content_hash,'reason',btrim(p_reason),'plan_version_id',version_id),repeat('0',64));
 insert into public.event_outbox(aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values('subscription_plan',p.plan_code,case when p_approve then 'SubscriptionPlanPublishedV1' else 'SubscriptionPlanRejectedV1' end,correlation,result||jsonb_build_object('plan_code',p.plan_code),'subscription_plan.decision:'||p.id::text);
 perform private.finish_admin_command('subscription_plan.decide',p_idempotency_key,a,result);return result;
end$function$;

CREATE OR REPLACE FUNCTION public.decide_benefit_admission_policy_v1(p_policy_id uuid, p_expected_content_hash text, p_approve boolean, p_reference text, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
 SET "TimeZone" TO 'UTC'
AS $function$declare p public.benefit_admission_policy_versions_v1%rowtype;d public.benefit_admission_policy_decisions_v1%rowtype;result text;correlation uuid:=extensions.gen_random_uuid();begin
 if not coalesce(private.benefit_admission_staff_v1(),false)then raise exception'BENEFIT_POLICY_FINANCE_AAL2_REQUIRED'using errcode='42501';end if;
 select*into p from public.benefit_admission_policy_versions_v1 where id=p_policy_id;
 if p.id is null then raise exception'BENEFIT_POLICY_INDEPENDENT_REVIEW_REQUIRED'using errcode='42501';end if;
 perform private.assert_independent_review_v1(array[p.created_by],auth.uid(),'BENEFIT_POLICY_INDEPENDENT_REVIEW_REQUIRED','benefit_admission_policy',p.id::text);
 if p_approve is null or length(btrim(coalesce(p_reference,'')))not between 8 and 1000 or length(btrim(coalesce(p_reason,'')))not between 10 and 2000 then raise exception'INVALID_BENEFIT_POLICY_REVIEW'using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('benefit-admission:'||p.benefit_version_id::text,0)); if not coalesce(private.benefit_admission_staff_v1(),false)then raise exception'BENEFIT_POLICY_FINANCE_AAL2_REQUIRED'using errcode='42501';end if;
select*into d from public.benefit_admission_policy_decisions_v1 where policy_id=p.id;result:=case when p_approve then'APPROVE'else'REJECT'end;
 if p_expected_content_hash is distinct from p.content_hash then raise exception'STALE_BENEFIT_ADMISSION_POLICY'using errcode='PT409';end if;
 if d.policy_id is not null then if d.decided_by=auth.uid()and d.decision=result and d.reference=btrim(p_reference)and d.reason=btrim(p_reason)then return jsonb_build_object('outcome','BENEFIT_ADMISSION_POLICY_REVIEWED','decision',d.decision);end if;raise exception'BENEFIT_POLICY_ALREADY_REVIEWED'using errcode='55000';end if;
 if p_approve and(private.benefit_admission_head_v1(p.benefit_version_id)is distinct from p.expected_head_id or private.canonical_request_hash(private.benefit_admission_source_v1(p.benefit_version_id))is distinct from p.source_hash or not private.benefit_admission_legacy_supported_v1(p))then raise exception'STALE_BENEFIT_ADMISSION_POLICY'using errcode='PT409';end if;
 if p_approve and exists(select 1 from jsonb_array_elements(p.box_source_snapshot)b where not exists(select 1 from public.box_versions v where v.id=(b->>'box_version_id')::uuid and v.content_hash=b->>'content_hash'and v.status='ACTIVE'))then raise exception'BENEFIT_POLICY_ACTIVE_BOX_REQUIRED'using errcode='23514';end if;
 insert into public.benefit_admission_policy_decisions_v1(policy_id,content_hash,decision,reference,reason,decided_by)values(p.id,p.content_hash,result,btrim(p_reference),btrim(p_reason),auth.uid());
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)values(null,auth.uid(),'USER','benefit.admission_policy.reviewed','benefit_policy',p.id::text,correlation,jsonb_build_object('content_hash',p.content_hash,'decision',result),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload)values(null,'benefit_policy',p.id::text,'BenefitAdmissionPolicyReviewedV1',correlation,jsonb_build_object('policy_id',p.id,'content_hash',p.content_hash,'decision',result));
 return jsonb_build_object('outcome','BENEFIT_ADMISSION_POLICY_REVIEWED','decision',result);
end$function$;

CREATE OR REPLACE FUNCTION public.approve_box_configuration_v1(p_plan_box_rule_id uuid, p_expected_source_hash text, p_reason text, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'private'
AS $function$declare a uuid:=auth.uid();s jsonb;r jsonb;org uuid;approval uuid;h text;begin
 if a is null or auth.jwt()->>'aal'is distinct from'aal2'or not private.has_platform_role(array['SUPER_ADMIN','FINANCE_MANAGER'],a)then raise exception'BOX_CONFIGURATION_APPROVAL_DENIED'using errcode='42501';end if;
 if p_expected_source_hash is null or length(btrim(coalesce(p_reason,'')))not between 10 and 2000 then raise exception'INVALID_BOX_CONFIGURATION_APPROVAL'using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('box-configuration-rule:'||p_plan_box_rule_id::text,0));
 select e.organization_id into org from public.audit_events e where e.action='admin.plan_box.linked'and e.resource_id=p_plan_box_rule_id::text order by e.id limit 1;
 s:=private.box_configuration_source_v1(p_plan_box_rule_id);
 perform private.assert_independent_review_v1(array[nullif(s->>'box_creator','')::uuid,nullif(s->>'rule_creator','')::uuid],a,'BOX_CONFIGURATION_SELF_APPROVAL_DENIED','plan_box_rule',p_plan_box_rule_id::text);
 perform pg_advisory_xact_lock(hashtextextended('platform.account.access',0));
 perform id from auth.users where id=a for share;
 perform user_id from public.platform_user_roles where user_id=a and revoked_at is null order by role_code for share;
 if auth.jwt()->>'aal'is distinct from'aal2'or not private.has_platform_role(array['SUPER_ADMIN','FINANCE_MANAGER'],a)then raise exception'BOX_CONFIGURATION_APPROVAL_DENIED'using errcode='42501';end if;
 h:=private.canonical_request_hash(jsonb_build_object('rule',p_plan_box_rule_id,'source_hash',p_expected_source_hash,'reason',btrim(p_reason)));
 r:=private.begin_credit_command(org,'box.configuration.approve',p_idempotency_key,h,a);if r is not null then return r;end if;
 if private.canonical_request_hash(s)is distinct from p_expected_source_hash then raise exception'STALE_BOX_CONFIGURATION_SOURCE'using errcode='PT409';end if;
 perform 1 from public.box_versions b where b.id=(s->>'box_version_id')::uuid and b.status='ACTIVE'and b.effective_from<=clock_timestamp()and(b.effective_to is null or b.effective_to>clock_timestamp())for update;
 if not found or not exists(select 1 from public.subscription_plan_versions where id=(s->>'plan_version_id')::uuid and currency=s->>'currency')or not exists(select 1 from public.plan_box_rules where id=p_plan_box_rule_id and status='ACTIVE')
 or exists(select 1 from public.box_slots slot join public.benefit_versions v on v.id=any(slot.allowed_benefit_version_ids)where slot.box_version_id=(s->>'box_version_id')::uuid and(v.status<>'ACTIVE'or v.effective_from>clock_timestamp()or(v.effective_to is not null and v.effective_to<=clock_timestamp())))then raise exception'BOX_CONFIGURATION_SOURCE_NOT_ACTIVE'using errcode='55000';end if;
 -- Locks and authority are checked after every potentially blocking source
 -- lock; a revoked reviewer cannot complete an approval after waiting.
 perform pg_advisory_xact_lock(hashtextextended('platform.account.access',0));
 perform id from auth.users where id=a for share;
 perform user_id from public.platform_user_roles where user_id=a and revoked_at is null order by role_code for share;
 if auth.uid()is distinct from a or auth.jwt()->>'aal'is distinct from'aal2'or not private.has_platform_role(array['SUPER_ADMIN','FINANCE_MANAGER'],a)then raise exception'BOX_CONFIGURATION_APPROVAL_DENIED'using errcode='42501';end if;
 s:=private.box_configuration_source_v1(p_plan_box_rule_id);
 if private.canonical_request_hash(s)is distinct from p_expected_source_hash then raise exception'STALE_BOX_CONFIGURATION_SOURCE'using errcode='PT409';end if;
 insert into public.box_configuration_approvals_v1(plan_box_rule_id,source_snapshot,source_hash,approved_by,reason)values(p_plan_box_rule_id,s,p_expected_source_hash,a,btrim(p_reason))returning id into approval;
 r:=jsonb_build_object('outcome','BOX_CONFIGURATION_APPROVED','approval_id',approval,'plan_box_rule_id',p_plan_box_rule_id,'source_hash',p_expected_source_hash);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)values(org,a,'USER','box.configuration.approved','box_configuration_approval',approval::text,p_correlation_id,r,repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)values(org,'box_configuration_approval',approval::text,'BoxConfigurationApprovedV1',p_correlation_id,r,p_idempotency_key);
 perform private.finish_credit_command(org,'box.configuration.approve',p_idempotency_key,r);return r;
end$function$;

commit;
