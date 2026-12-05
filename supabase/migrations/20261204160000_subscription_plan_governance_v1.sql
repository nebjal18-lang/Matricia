-- Governed administration of Premium / Gold / Platinum subscription offers.
-- A finance administrator proposes a price version (exact minor units, never
-- floats); a second, independent administrator approves it. Approval inserts
-- a new immutable ACTIVE row in public.subscription_plan_versions. Earlier
-- versions stay untouched for existing subscriptions; the public projection
-- shows only the latest active version of each offer.
begin;

create table private.subscription_plan_proposals_v1(
 id uuid primary key default extensions.gen_random_uuid(),
 plan_code text not null check(plan_code in('PREMIUM','GOLD','PLATINUM')),
 currency character(3) not null check(currency~'^[A-Z]{3}$'),
 monthly_price_minor bigint not null check(monthly_price_minor between 0 and 100000000000),
 annual_price_minor bigint not null check(annual_price_minor between 0 and 1200000000000),
 monthly_credit_grant bigint not null check(monthly_credit_grant between 0 and 10000000),
 core_allocation_basis_points integer not null check(core_allocation_basis_points between 0 and 10000),
 valid_from date not null,
 reason text not null check(length(btrim(reason)) between 10 and 2000),
 content_hash text not null check(content_hash~'^[0-9a-f]{64}$'),
 status text not null default 'DRAFT' check(status in('DRAFT','PUBLISHED','REJECTED')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 decided_by uuid references auth.users(id),
 decided_at timestamptz,
 decision_reason text check(decision_reason is null or length(btrim(decision_reason)) between 10 and 2000),
 published_version_id uuid references public.subscription_plan_versions(id),
 check((status='DRAFT')=(decided_by is null and decided_at is null and decision_reason is null)),
 check((status='PUBLISHED')=(published_version_id is not null))
);
create index subscription_plan_proposals_v1_recent on private.subscription_plan_proposals_v1(created_at desc,id desc);
alter table private.subscription_plan_proposals_v1 enable row level security;
revoke all on table private.subscription_plan_proposals_v1 from public,anon,authenticated,service_role;

create function private.subscription_plan_governor_v1(p_actor uuid default auth.uid())returns boolean language sql stable security definer set search_path=pg_catalog,private as $$
 select p_actor is not null and coalesce(auth.jwt()->>'aal','')='aal2' and private.has_platform_role(array['FINANCE_MANAGER','SUPER_ADMIN','MATRICIA_ADMIN'],p_actor)
$$;
revoke all on function private.subscription_plan_governor_v1(uuid) from public,anon,authenticated,service_role;

create function public.propose_subscription_plan_version_v1(p_plan_code text,p_currency text,p_monthly_price_minor bigint,p_annual_price_minor bigint,p_monthly_credit_grant bigint,p_core_allocation_basis_points integer,p_valid_from date,p_reason text,p_idempotency_key text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare a uuid:=auth.uid();h text;result jsonb;p private.subscription_plan_proposals_v1%rowtype;correlation uuid:=extensions.gen_random_uuid();
begin
 if not private.subscription_plan_governor_v1(a) then raise exception 'SUBSCRIPTION_PLAN_GOVERNANCE_DENIED' using errcode='42501';end if;
 if coalesce(p_plan_code,'') not in('PREMIUM','GOLD','PLATINUM') or coalesce(p_currency,'')!~'^[A-Z]{3}$'
  or p_monthly_price_minor is null or p_monthly_price_minor not between 0 and 100000000000
  or p_annual_price_minor is null or p_annual_price_minor not between 0 and 1200000000000
  or p_monthly_credit_grant is null or p_monthly_credit_grant not between 0 and 10000000
  or p_core_allocation_basis_points is null or p_core_allocation_basis_points not between 0 and 10000
  or p_valid_from is null or p_valid_from<current_date or p_valid_from>current_date+366
  or length(btrim(coalesce(p_reason,''))) not between 10 and 2000 then
  raise exception 'SUBSCRIPTION_PLAN_PROPOSAL_INVALID' using errcode='22023';end if;
 h:=encode(extensions.digest(convert_to(jsonb_build_object('plan_code',p_plan_code,'currency',p_currency,'monthly_price_minor',p_monthly_price_minor::text,'annual_price_minor',p_annual_price_minor::text,'monthly_credit_grant',p_monthly_credit_grant::text,'core_allocation_basis_points',p_core_allocation_basis_points,'valid_from',p_valid_from,'reason',btrim(p_reason))::text,'UTF8'),'sha256'),'hex');
 result:=private.begin_admin_command('subscription_plan.propose',p_idempotency_key,h,a);if result is not null then return result;end if;
 insert into private.subscription_plan_proposals_v1(plan_code,currency,monthly_price_minor,annual_price_minor,monthly_credit_grant,core_allocation_basis_points,valid_from,reason,content_hash,created_by)
 values(p_plan_code,p_currency,p_monthly_price_minor,p_annual_price_minor,p_monthly_credit_grant,p_core_allocation_basis_points,p_valid_from,btrim(p_reason),h,a) returning * into p;
 result:=jsonb_build_object('outcome','SUBSCRIPTION_PLAN_PROPOSED','proposal_id',p.id,'content_hash',p.content_hash);
 insert into public.audit_events(actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(a,'USER','subscription_plan.proposed','subscription_plan_proposal',p.id::text,correlation,jsonb_build_object('plan_code',p.plan_code,'content_hash',p.content_hash,'reason',p.reason),repeat('0',64));
 insert into public.event_outbox(aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values('subscription_plan',p.plan_code,'SubscriptionPlanProposedV1',correlation,result||jsonb_build_object('plan_code',p.plan_code),'subscription_plan.proposed:'||p.id::text);
 perform private.finish_admin_command('subscription_plan.propose',p_idempotency_key,a,result);return result;
end$$;

-- Versions stay immutable; the only permitted change is the governed retirement of a
-- never-used ACTIVE version, flagged by a transaction-local setting that only the
-- decision function raises (no client role holds UPDATE on this table).
create function private.subscription_plan_versions_immutable_v1()returns trigger language plpgsql set search_path=pg_catalog as $$
begin
 if tg_op='UPDATE' and current_setting('matricia.plan_version_retirement',true)='on' and old.status='ACTIVE' and new.status='RETIRED' and new.valid_to is not null
  and (to_jsonb(new)-'status'-'valid_to')=(to_jsonb(old)-'status'-'valid_to') then return new;end if;
 raise exception 'IMMUTABLE_RECORD' using errcode='55000';
end$$;
revoke all on function private.subscription_plan_versions_immutable_v1() from public,anon,authenticated,service_role;
drop trigger subscription_plan_versions_immutable on public.subscription_plan_versions;
create trigger subscription_plan_versions_immutable before update or delete on public.subscription_plan_versions for each row execute function private.subscription_plan_versions_immutable_v1();

create function private.subscription_plan_version_in_use_v1(p_version_id uuid)returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from public.subscriptions where plan_version_id=p_version_id or pending_plan_version_id=p_version_id)
  or exists(select 1 from public.subscription_cycles where plan_version_id=p_version_id)
  or exists(select 1 from public.plan_entitlements where plan_version_id=p_version_id)
  or exists(select 1 from public.plan_box_rules where plan_version_id=p_version_id)
  or exists(select 1 from public.subscription_payment_intents where plan_version_id=p_version_id)
  or exists(select 1 from public.subscription_payment_preparations where plan_version_id=p_version_id)
  or exists(select 1 from private.subscription_prepared_box_terms_v1 where plan_version_id=p_version_id)
  or exists(select 1 from private.subscription_upgrade_policies_v1 where source_plan_version_id=p_version_id or target_plan_version_id=p_version_id)
  or exists(select 1 from private.subscription_upgrade_quotes_v1 where source_plan_version_id=p_version_id or target_plan_version_id=p_version_id)
$$;
revoke all on function private.subscription_plan_version_in_use_v1(uuid) from public,anon,authenticated,service_role;

create function public.decide_subscription_plan_version_v1(p_proposal_id uuid,p_expected_hash text,p_approve boolean,p_reason text,p_idempotency_key text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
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
 if p.created_by=a then raise exception 'SUBSCRIPTION_PLAN_INDEPENDENT_REVIEW_REQUIRED' using errcode='42501';end if;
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
end$$;

create function public.get_subscription_plan_governance_v1()returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare a uuid:=auth.uid();
begin
 if not private.subscription_plan_governor_v1(a) then raise exception 'SUBSCRIPTION_PLAN_GOVERNANCE_DENIED' using errcode='42501';end if;
 return jsonb_build_object(
  'actor_id',a,
  'current',coalesce((select jsonb_agg(row_to_json(x)::jsonb order by x.monthly_price_minor,x.plan_code) from(
   select distinct on(plan.id) plan.code plan_code,version.id plan_version_id,version.version,version.currency::text currency,version.monthly_price_minor::text monthly_price_minor,version.annual_price_minor::text annual_price_minor,version.monthly_credit_grant::text monthly_credit_grant,version.core_allocation_basis_points,version.valid_from
   from public.subscription_plans plan join public.subscription_plan_versions version on version.plan_id=plan.id
   where plan.status='ACTIVE' and version.status='ACTIVE' and version.valid_from<=current_date and(version.valid_to is null or version.valid_to>=current_date)
   order by plan.id,version.version desc) x),'[]'::jsonb),
  'proposals',coalesce((select jsonb_agg(row_to_json(y)::jsonb order by y.created_at desc,y.id desc) from(
   select id,plan_code,currency::text currency,monthly_price_minor::text monthly_price_minor,annual_price_minor::text annual_price_minor,monthly_credit_grant::text monthly_credit_grant,core_allocation_basis_points,valid_from,reason,content_hash,status,created_by,created_at,decided_by,decided_at,decision_reason,published_version_id
   from private.subscription_plan_proposals_v1 order by created_at desc,id desc limit 30) y),'[]'::jsonb));
end$$;

revoke all on function public.propose_subscription_plan_version_v1(text,text,bigint,bigint,bigint,integer,date,text,text),public.decide_subscription_plan_version_v1(uuid,text,boolean,text,text),public.get_subscription_plan_governance_v1() from public,anon,authenticated,service_role;
grant execute on function public.propose_subscription_plan_version_v1(text,text,bigint,bigint,bigint,integer,date,text,text),public.decide_subscription_plan_version_v1(uuid,text,boolean,text,text),public.get_subscription_plan_governance_v1() to authenticated;

-- The public offer shows only the latest active version of each plan.
create or replace function public.get_public_subscription_plans()
 returns table(id uuid,code text,currency text,monthly_price_minor text,annual_price_minor text,monthly_credit_grant text)
 language sql stable security definer set search_path to 'pg_catalog','public' as $$
  select current_version.id,current_version.code,current_version.currency,current_version.monthly_price_minor::text,current_version.annual_price_minor,current_version.monthly_credit_grant
  from(
   select distinct on(plan.id) version.id,plan.code,version.currency::text currency,version.monthly_price_minor,version.annual_price_minor::text annual_price_minor,version.monthly_credit_grant::text monthly_credit_grant
   from public.subscription_plan_versions version
   join public.subscription_plans plan on plan.id = version.plan_id
   where version.status = 'ACTIVE'
     and plan.status = 'ACTIVE'
     and version.valid_from <= current_date
     and (version.valid_to is null or version.valid_to >= current_date)
     and plan.code in ('PREMIUM', 'GOLD', 'PLATINUM')
   order by plan.id,version.version desc) current_version
  order by current_version.monthly_price_minor, current_version.code
$$;
-- keep the existing callable surface: anonymous visitors read the projection only.
revoke all on function public.get_public_subscription_plans() from public;
grant execute on function public.get_public_subscription_plans() to anon,authenticated;

commit;
