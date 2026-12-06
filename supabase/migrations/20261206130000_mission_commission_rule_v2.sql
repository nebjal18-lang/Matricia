-- Mission commission rule V2 (docs/finance/PROPOSITION_REGLE_COMMISSION_MISSIONS_V2.md).
-- Replaces the per-franchise 50/25/25 split for mission commissions only; the Core + entry-fee pot is unchanged.
-- The realizing subcontractor keeps (100 % - commission rate) of the price excluding tax; the commission, minus
-- versioned fees, is split per case:
--  A-E  franchise cases; attribution reuses the immutable franchise_network_referrals (frozen at acceptance);
--  F    mission between a subcontractor and the client it invited (reduced, administrable rate);
--  PRIME first paid mission of that client with another subcontractor: one-time introduction bonus to the inviter.
-- Rule versions, cases and decisions are insert-only; allocations freeze the version in force at payment time.

create table public.mission_commission_rule_versions(
 id uuid primary key default extensions.gen_random_uuid(),
 version integer not null unique check(version>0),
 commission_rate_bps integer not null check(commission_rate_bps between 0 and 10000),
 provider_client_commission_rate_bps integer not null check(provider_client_commission_rate_bps between 0 and 10000),
 fee_categories text[] not null check(cardinality(fee_categories) between 1 and 20),
 commission_rounding text not null check(commission_rounding='HALF_UP'),
 rounding_policy text not null check(rounding_policy='LARGEST_REMAINDER_SHARE_DESC_THEN_FRANCHISEE_NEOXA_ASMA_PROVIDER'),
 vat_treatment text not null check(vat_treatment='EXCLUDED_FROM_SPLIT'),
 effective_from timestamptz not null,
 reason text not null check(length(btrim(reason)) between 10 and 1000),
 content_hash text not null check(content_hash~'^[0-9a-f]{64}$'),
 proposed_by uuid references auth.users(id),
 proposed_at timestamptz not null default clock_timestamp()
);

create table public.mission_commission_rule_cases(
 rule_version_id uuid not null references public.mission_commission_rule_versions(id) on delete restrict,
 case_code text not null check(case_code in('A','B','C','D','E','F','F_FRANCHISE','PRIME','PRIME_FRANCHISE')),
 franchisee_numerator integer not null check(franchisee_numerator>=0),
 neoxa_jalil_numerator integer not null check(neoxa_jalil_numerator>=0),
 asma_matricia_numerator integer not null check(asma_matricia_numerator>=0),
 inviting_provider_numerator integer not null default 0 check(inviting_provider_numerator>=0),
 denominator integer not null check(denominator between 1 and 1000000),
 primary key(rule_version_id,case_code),
 check(franchisee_numerator+neoxa_jalil_numerator+asma_matricia_numerator+inviting_provider_numerator=denominator),
 -- Franchise IT: Mme Asma-Matricia receives no share of the IT distribution (AGENTS.md).
 check(case_code<>'E' or asma_matricia_numerator=0),
 -- Only the introduction bonus pays the inviting subcontractor; cases without a franchisee pay none.
 check(case_code in('PRIME','PRIME_FRANCHISE') or inviting_provider_numerator=0),
 check(case_code not in('F','PRIME') or franchisee_numerator=0)
);

create table public.mission_commission_rule_decisions(
 rule_version_id uuid primary key references public.mission_commission_rule_versions(id) on delete restrict,
 decision text not null check(decision in('APPROVED','REJECTED')),
 effective_at timestamptz,
 reason text not null check(length(btrim(reason)) between 10 and 1000),
 decided_by uuid references auth.users(id),
 self_approved_in_bootstrap boolean not null default false,
 decided_at timestamptz not null default clock_timestamp(),
 check((decision='APPROVED')=(effective_at is not null))
);

-- "Inviter mon client": a subcontractor invites a client; origin frozen at acceptance (same model as franchise network invitations).
create table public.provider_client_invitations(
 id uuid primary key,
 provider_organization_id uuid not null references public.organizations(id) on delete restrict,
 contact_email extensions.citext not null check(length(contact_email::text)<=320),
 locale text not null check(locale in('fr','ar')),
 status text not null default 'QUEUED' check(status in('QUEUED','REGISTERED','EXPIRED','REVOKED')),
 expires_at timestamptz not null default clock_timestamp()+interval '30 days',
 invited_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 registered_at timestamptz,
 check(expires_at>created_at),
 check(status<>'REGISTERED' or registered_at is not null)
);
create unique index provider_client_invitations_active_idx on public.provider_client_invitations(provider_organization_id,contact_email) where status='QUEUED';
create table private.provider_client_invitation_tokens(
 invitation_id uuid primary key references public.provider_client_invitations(id) on delete restrict,
 token_hash text not null unique check(token_hash~'^[0-9a-f]{64}$')
);
revoke all on private.provider_client_invitation_tokens from public,anon,authenticated,service_role;

create table public.provider_client_referrals(
 invitation_id uuid primary key references public.provider_client_invitations(id) on delete restrict,
 provider_organization_id uuid not null references public.organizations(id) on delete restrict,
 client_organization_id uuid not null unique references public.organizations(id) on delete restrict,
 accepted_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 check(provider_organization_id<>client_organization_id)
);

create table public.mission_commission_allocations(
 id uuid primary key default extensions.gen_random_uuid(),
 payment_evidence_id uuid not null unique references public.direct_client_provider_payments(id) on delete restrict,
 mission_id uuid not null references public.missions(id) on delete restrict,
 franchise_id uuid references public.franchises(id) on delete restrict,
 client_organization_id uuid not null references public.organizations(id) on delete restrict,
 provider_organization_id uuid not null references public.organizations(id) on delete restrict,
 inviting_provider_organization_id uuid references public.organizations(id) on delete restrict,
 case_code text not null check(case_code in('A','B','C','D','E','F','F_FRANCHISE','PRIME','PRIME_FRANCHISE')),
 rule_version_id uuid not null references public.mission_commission_rule_versions(id) on delete restrict,
 rule_snapshot jsonb not null check(jsonb_typeof(rule_snapshot)='object'),
 attribution_snapshot jsonb not null check(jsonb_typeof(attribution_snapshot)='object'),
 commission_rate_bps integer not null check(commission_rate_bps between 0 and 10000),
 price_ex_tax_minor bigint not null check(price_ex_tax_minor>0),
 commission_minor bigint not null check(commission_minor>=0),
 fees_minor bigint not null check(fees_minor>=0),
 net_commission_minor bigint not null check(net_commission_minor>=0),
 subcontractor_minor bigint not null check(subcontractor_minor>=0),
 currency char(3) not null check(currency~'^[A-Z]{3}$'),
 paid_at timestamptz not null,
 correlation_id uuid not null,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 check(commission_minor+subcontractor_minor=price_ex_tax_minor),
 check(net_commission_minor=commission_minor-fees_minor),
 check((case_code in('PRIME','PRIME_FRANCHISE'))=(inviting_provider_organization_id is not null))
);
create index mission_commission_allocations_franchise_idx on public.mission_commission_allocations(franchise_id,created_at desc);

-- One introduction bonus per invited client, ever: the primary key is the hard guarantee under concurrency.
create table public.mission_commission_introduction_bonuses(
 client_organization_id uuid primary key references public.organizations(id) on delete restrict,
 inviting_provider_organization_id uuid not null references public.organizations(id) on delete restrict,
 allocation_id uuid not null unique references public.mission_commission_allocations(id) on delete restrict,
 created_at timestamptz not null default clock_timestamp(),
 unique(client_organization_id,inviting_provider_organization_id)
);

create table public.mission_commission_fee_lines(
 allocation_id uuid not null references public.mission_commission_allocations(id) on delete restrict,
 line_no integer not null check(line_no between 1 and 50),
 category text not null check(category~'^[A-Z][A-Z0-9_]{2,63}$'),
 amount_minor bigint not null check(amount_minor>0),
 reference text not null check(length(btrim(reference)) between 3 and 200),
 primary key(allocation_id,line_no)
);

create table public.mission_commission_ledger_entries(
 id bigint generated always as identity primary key,
 allocation_id uuid not null references public.mission_commission_allocations(id) on delete restrict,
 beneficiary_code text not null check(beneficiary_code in('FRANCHISEE','NEOXA_JALIL','ASMA_MATRICIA','INVITING_PROVIDER')),
 numerator integer not null check(numerator>=0),
 denominator integer not null check(denominator>0),
 amount_minor bigint not null check(amount_minor>=0),
 rounding_adjustment_minor integer not null check(rounding_adjustment_minor between 0 and 1),
 currency char(3) not null check(currency~'^[A-Z]{3}$'),
 created_at timestamptz not null default clock_timestamp(),
 unique(allocation_id,beneficiary_code)
);

create function private.prevent_mission_commission_change() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin raise exception 'IMMUTABLE_MISSION_COMMISSION_RECORD' using errcode='55000'; end$$;

create trigger mission_commission_rule_versions_immutable before update or delete on public.mission_commission_rule_versions for each row execute function private.prevent_mission_commission_change();
create trigger mission_commission_rule_cases_immutable before update or delete on public.mission_commission_rule_cases for each row execute function private.prevent_mission_commission_change();
create trigger mission_commission_rule_decisions_immutable before update or delete on public.mission_commission_rule_decisions for each row execute function private.prevent_mission_commission_change();
create trigger mission_commission_allocations_immutable before update or delete on public.mission_commission_allocations for each row execute function private.prevent_mission_commission_change();
create trigger mission_commission_bonuses_immutable before update or delete on public.mission_commission_introduction_bonuses for each row execute function private.prevent_mission_commission_change();
create trigger mission_commission_fee_lines_immutable before update or delete on public.mission_commission_fee_lines for each row execute function private.prevent_mission_commission_change();
create trigger mission_commission_ledger_immutable before update or delete on public.mission_commission_ledger_entries for each row execute function private.prevent_mission_commission_change();
create trigger provider_client_referrals_immutable before update or delete on public.provider_client_referrals for each row execute function private.prevent_mission_commission_change();

-- Every allocation has exactly four ledger lines summing to the net commission (checked at commit).
create function private.assert_mission_commission_ledger_total() returns trigger
language plpgsql set search_path=pg_catalog,public as $$
declare expected bigint; actual bigint; items integer;
begin
 select net_commission_minor into expected from public.mission_commission_allocations where id=new.allocation_id;
 select count(*),coalesce(sum(amount_minor),0) into items,actual from public.mission_commission_ledger_entries where allocation_id=new.allocation_id;
 if items<>4 or actual<>expected then raise exception 'UNBALANCED_MISSION_COMMISSION_LEDGER' using errcode='23514'; end if;
 return null;
end$$;
create constraint trigger mission_commission_ledger_total after insert on public.mission_commission_ledger_entries
 deferrable initially deferred for each row execute function private.assert_mission_commission_ledger_total();

-- Each version carries the nine cases (checked at commit).
create function private.assert_mission_commission_rule_complete() returns trigger
language plpgsql set search_path=pg_catalog,public as $$
begin
 if (select count(*) from public.mission_commission_rule_cases where rule_version_id=new.id)<>9 then
  raise exception 'INCOMPLETE_MISSION_COMMISSION_RULE' using errcode='23514';
 end if;
 return null;
end$$;
create constraint trigger mission_commission_rule_complete after insert on public.mission_commission_rule_versions
 deferrable initially deferred for each row execute function private.assert_mission_commission_rule_complete();

create function private.mission_commission_read_access(p_actor uuid default auth.uid()) returns boolean
language sql stable security definer set search_path=pg_catalog,public,private as $$
 select p_actor is not null and private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','FINANCE_MANAGER','READ_ONLY_AUDITOR'],p_actor)
$$;

create function private.mission_commission_write_access(p_actor uuid default auth.uid()) returns boolean
language sql stable security definer set search_path=pg_catalog,public,private as $$
 select p_actor is not null and coalesce(auth.jwt()->>'aal','')='aal2'
  and private.has_platform_role(array['SUPER_ADMIN','FINANCE_MANAGER'],p_actor)
$$;

-- Approved version in force at p_at: latest effective_at, then highest version.
create function private.mission_commission_rule_at_v2(p_at timestamptz) returns uuid
language sql stable security definer set search_path=pg_catalog,public as $$
 select v.id from public.mission_commission_rule_versions v
 join public.mission_commission_rule_decisions d on d.rule_version_id=v.id and d.decision='APPROVED'
 where d.effective_at<=p_at order by d.effective_at desc,v.version desc limit 1
$$;

-- Exact split: floor shares, then remaining minor units by largest remainder,
-- ties by larger share, then FRANCHISEE, NEOXA_JALIL, ASMA_MATRICIA, INVITING_PROVIDER.
create function private.mission_commission_split_v2(p_net bigint,p_f integer,p_n integer,p_a integer,p_p integer,p_d integer)
returns table(beneficiary_code text,numerator integer,amount_minor bigint,rounding_adjustment_minor integer)
language plpgsql immutable set search_path=pg_catalog as $$
declare nums integer[]:=array[p_f,p_n,p_a,p_p]; codes text[]:=array['FRANCHISEE','NEOXA_JALIL','ASMA_MATRICIA','INVITING_PROVIDER'];
 base bigint[]:=array[0,0,0,0]; rems bigint[]:=array[0,0,0,0]; adj integer[]:=array[0,0,0,0]; leftover bigint; i integer; pick integer;
begin
 if p_net<0 or p_d<=0 or p_f<0 or p_n<0 or p_a<0 or p_p<0 or p_f+p_n+p_a+p_p<>p_d then raise exception 'INVALID_MISSION_COMMISSION_SPLIT' using errcode='22023'; end if;
 for i in 1..4 loop base[i]:=(p_net*nums[i])/p_d; rems[i]:=(p_net*nums[i])%p_d; end loop;
 leftover:=p_net-base[1]-base[2]-base[3]-base[4];
 while leftover>0 loop
  pick:=null;
  for i in 1..4 loop
   if adj[i]=0 and nums[i]>0 and (pick is null or rems[i]>rems[pick] or (rems[i]=rems[pick] and nums[i]>nums[pick])) then pick:=i; end if;
  end loop;
  adj[pick]:=1; leftover:=leftover-1;
 end loop;
 for i in 1..4 loop
  beneficiary_code:=codes[i]; numerator:=nums[i]; amount_minor:=base[i]+adj[i]; rounding_adjustment_minor:=adj[i]; return next;
 end loop;
end$$;

-- Case from frozen attributions, in order:
--  F/F_FRANCHISE  the client was invited by this very provider;
--  PRIME/PRIME_FRANCHISE  the client was invited by another provider and no bonus was paid yet for this client;
--  E  IT franchise; C  franchise operator is the provider; A/B/D  accepted franchise referrals of client and provider.
-- For F and PRIME the franchisee is the franchise that brought the realizing provider, if any.
create function private.mission_commission_case_v2(p_franchise_id uuid,p_client uuid,p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare f public.franchises%rowtype; ci uuid; pi uuid; c text; pc public.provider_client_referrals%rowtype; pf public.franchise_network_referrals%rowtype;
begin
 select * into pc from public.provider_client_referrals where client_organization_id=p_client;
 if pc.invitation_id is not null and (pc.provider_organization_id=p_provider
  or not exists(select 1 from public.mission_commission_introduction_bonuses b where b.client_organization_id=p_client)) then
  select * into pf from public.franchise_network_referrals where target_organization_id=p_provider and prospect_type='PROVIDER';
  if p_franchise_id is not null and p_franchise_id is distinct from pf.source_franchise_id then raise exception 'INVALID_MISSION_COMMISSION_FRANCHISE' using errcode='22023'; end if;
  c:=case when pc.provider_organization_id=p_provider then 'F' else 'PRIME' end||case when pf.invitation_id is not null then '_FRANCHISE' else '' end;
  return jsonb_build_object('case_code',c,'franchise_id',pf.source_franchise_id,'provider_referral_invitation_id',pf.invitation_id,
   'provider_client_invitation_id',pc.invitation_id,'inviting_provider_organization_id',case when c like 'PRIME%' then pc.provider_organization_id end);
 end if;
 if p_franchise_id is null then return jsonb_build_object('case_code','D','franchise_id',null); end if;
 select * into f from public.franchises where id=p_franchise_id;
 if not found then raise exception 'INVALID_MISSION_COMMISSION_FRANCHISE' using errcode='22023'; end if;
 select invitation_id into ci from public.franchise_network_referrals where source_franchise_id=f.id and target_organization_id=p_client and prospect_type='CLIENT';
 select invitation_id into pi from public.franchise_network_referrals where source_franchise_id=f.id and target_organization_id=p_provider and prospect_type='PROVIDER';
 c:=case when f.franchise_type='IT' then 'E'
  when f.operator_organization_id=p_provider then 'C'
  when ci is not null and pi is not null then 'A'
  when ci is not null or pi is not null then 'B'
  else 'D' end;
 return jsonb_build_object('case_code',c,'franchise_id',f.id,'franchise_type',f.franchise_type,'operator_organization_id',f.operator_organization_id,
  'client_referral_invitation_id',ci,'provider_referral_invitation_id',pi);
end$$;

create function private.mission_commission_rule_json_v2(p_id uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public as $$
 select jsonb_build_object('id',v.id,'version',v.version,'commission_rate_bps',v.commission_rate_bps,'provider_client_commission_rate_bps',v.provider_client_commission_rate_bps,
  'fee_categories',to_jsonb(v.fee_categories),'commission_rounding',v.commission_rounding,'rounding_policy',v.rounding_policy,'vat_treatment',v.vat_treatment,
  'effective_from',v.effective_from,'reason',v.reason,'content_hash',v.content_hash,'proposed_by',v.proposed_by,'proposed_at',v.proposed_at,
  'status',coalesce(d.decision,'PENDING'),'effective_at',d.effective_at,'decided_by',d.decided_by,'decided_at',d.decided_at,'decision_reason',d.reason,
  'self_approved_in_bootstrap',coalesce(d.self_approved_in_bootstrap,false),
  'cases',(select jsonb_agg(jsonb_build_object('case_code',c.case_code,'franchisee',c.franchisee_numerator,'neoxa_jalil',c.neoxa_jalil_numerator,
    'asma_matricia',c.asma_matricia_numerator,'inviting_provider',c.inviting_provider_numerator,'denominator',c.denominator)
    order by array_position(array['A','B','C','D','E','F','F_FRANCHISE','PRIME','PRIME_FRANCHISE'],c.case_code))
   from public.mission_commission_rule_cases c where c.rule_version_id=v.id))
 from public.mission_commission_rule_versions v left join public.mission_commission_rule_decisions d on d.rule_version_id=v.id where v.id=p_id
$$;

-- Pure server-side computation used by the allocation and the admin example.
create function private.mission_commission_compute_v2(p_rule_version_id uuid,p_case text,p_price_ex_tax_minor bigint,p_fees_minor bigint) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare v public.mission_commission_rule_versions%rowtype; c public.mission_commission_rule_cases%rowtype; rate integer; commission bigint; net bigint; lines jsonb;
begin
 select * into v from public.mission_commission_rule_versions where id=p_rule_version_id;
 select * into c from public.mission_commission_rule_cases where rule_version_id=p_rule_version_id and case_code=p_case;
 if v.id is null or c.case_code is null or p_price_ex_tax_minor is null or p_price_ex_tax_minor<=0 or p_fees_minor is null or p_fees_minor<0 then
  raise exception 'INVALID_MISSION_COMMISSION_INPUT' using errcode='22023';
 end if;
 rate:=case when c.case_code in('F','F_FRANCHISE') then v.provider_client_commission_rate_bps else v.commission_rate_bps end;
 commission:=(p_price_ex_tax_minor*rate+5000)/10000;
 if p_fees_minor>commission then raise exception 'MISSION_COMMISSION_FEES_EXCEED_COMMISSION' using errcode='22023'; end if;
 net:=commission-p_fees_minor;
 select jsonb_agg(jsonb_build_object('beneficiary_code',s.beneficiary_code,'numerator',s.numerator,'denominator',c.denominator,
  'amount_minor',s.amount_minor,'rounding_adjustment_minor',s.rounding_adjustment_minor))
 into lines from private.mission_commission_split_v2(net,c.franchisee_numerator,c.neoxa_jalil_numerator,c.asma_matricia_numerator,c.inviting_provider_numerator,c.denominator) s;
 return jsonb_build_object('rule_version_id',v.id,'version',v.version,'case_code',c.case_code,'commission_rate_bps',rate,'price_ex_tax_minor',p_price_ex_tax_minor,
  'commission_minor',commission,'fees_minor',p_fees_minor,'net_commission_minor',net,'subcontractor_minor',p_price_ex_tax_minor-commission,'shares',lines);
end$$;

-- Validates the nine cases {code: {franchisee, neoxa_jalil, asma_matricia, inviting_provider, denominator}}.
create function private.mission_commission_valid_cases_v2(p_cases jsonb) returns boolean
language plpgsql immutable set search_path=pg_catalog as $$
declare k text; x jsonb; f integer; n integer; a integer; p integer; d integer;
begin
 if jsonb_typeof(p_cases) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_cases))<>9 then return false; end if;
 foreach k in array array['A','B','C','D','E','F','F_FRANCHISE','PRIME','PRIME_FRANCHISE'] loop
  x:=p_cases->k;
  if jsonb_typeof(x) is distinct from 'object' then return false; end if;
  if coalesce(x->>'franchisee','')!~'^\d{1,7}$' or coalesce(x->>'neoxa_jalil','')!~'^\d{1,7}$' or coalesce(x->>'asma_matricia','')!~'^\d{1,7}$'
   or coalesce(x->>'inviting_provider','')!~'^\d{1,7}$' or coalesce(x->>'denominator','')!~'^\d{1,7}$' then return false; end if;
  f:=(x->>'franchisee')::integer; n:=(x->>'neoxa_jalil')::integer; a:=(x->>'asma_matricia')::integer; p:=(x->>'inviting_provider')::integer; d:=(x->>'denominator')::integer;
  if d not between 1 and 1000000 or f+n+a+p<>d then return false; end if;
  if k='E' and a<>0 then return false; end if;
  if k not in('PRIME','PRIME_FRANCHISE') and p<>0 then return false; end if;
  if k in('F','PRIME') and f<>0 then return false; end if;
 end loop;
 return true;
end$$;

create function public.propose_mission_commission_rule_v2(
 p_commission_rate_bps integer,p_provider_client_commission_rate_bps integer,p_cases jsonb,p_fee_categories text[],p_effective_from timestamptz,p_reason text,p_idempotency_key text,
 p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare a uuid:=auth.uid(); h text; r jsonb; id uuid; v integer; k text;
begin
 if not private.mission_commission_write_access(a) then raise exception 'MISSION_COMMISSION_RULE_DENIED' using errcode='42501'; end if;
 if p_commission_rate_bps is null or p_commission_rate_bps not between 0 and 10000
  or p_provider_client_commission_rate_bps is null or p_provider_client_commission_rate_bps not between 0 and 10000 then raise exception 'MISSION_COMMISSION_RATE_OUT_OF_RANGE' using errcode='22023'; end if;
 if not private.mission_commission_valid_cases_v2(p_cases) then raise exception 'MISSION_COMMISSION_SHARES_MUST_TOTAL_100' using errcode='22023'; end if;
 if p_fee_categories is null or cardinality(p_fee_categories) not between 1 and 20
  or exists(select 1 from unnest(p_fee_categories) x where x is null or x!~'^[A-Z][A-Z0-9_]{2,63}$')
  or (select count(distinct x) from unnest(p_fee_categories) x)<>cardinality(p_fee_categories)
  or length(btrim(coalesce(p_reason,''))) not between 10 and 1000
  or p_effective_from is null or p_effective_from<date_trunc('minute',clock_timestamp())
  or length(coalesce(p_idempotency_key,'')) not between 8 and 200
 then raise exception 'INVALID_MISSION_COMMISSION_RULE' using errcode='22023'; end if;
 h:=private.canonical_request_hash(jsonb_build_object('rate',p_commission_rate_bps,'provider_client_rate',p_provider_client_commission_rate_bps,'cases',p_cases,
  'fees',to_jsonb(p_fee_categories),'from',p_effective_from,'reason',btrim(p_reason)));
 r:=private.begin_admin_command('finance.mission_commission.rule.propose',p_idempotency_key,h,a); if r is not null then return r; end if;
 perform pg_advisory_xact_lock(hashtextextended('mission-commission-rule',0));
 select coalesce(max(version),0)+1 into v from public.mission_commission_rule_versions;
 insert into public.mission_commission_rule_versions(version,commission_rate_bps,provider_client_commission_rate_bps,fee_categories,commission_rounding,rounding_policy,vat_treatment,effective_from,reason,content_hash,proposed_by)
 values(v,p_commission_rate_bps,p_provider_client_commission_rate_bps,p_fee_categories,'HALF_UP','LARGEST_REMAINDER_SHARE_DESC_THEN_FRANCHISEE_NEOXA_ASMA_PROVIDER','EXCLUDED_FROM_SPLIT',
  p_effective_from,btrim(p_reason),h,a) returning mission_commission_rule_versions.id into id;
 foreach k in array array['A','B','C','D','E','F','F_FRANCHISE','PRIME','PRIME_FRANCHISE'] loop
  insert into public.mission_commission_rule_cases(rule_version_id,case_code,franchisee_numerator,neoxa_jalil_numerator,asma_matricia_numerator,inviting_provider_numerator,denominator)
  values(id,k,(p_cases->k->>'franchisee')::integer,(p_cases->k->>'neoxa_jalil')::integer,(p_cases->k->>'asma_matricia')::integer,(p_cases->k->>'inviting_provider')::integer,(p_cases->k->>'denominator')::integer);
 end loop;
 r:=jsonb_build_object('outcome','MISSION_COMMISSION_RULE_PROPOSED','rule_version_id',id,'version',v,'content_hash',h);
 insert into public.audit_events(actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(a,'USER','finance.mission_commission.rule.proposed','mission_commission_rule',id::text,p_correlation_id,
  jsonb_build_object('version',v,'commission_rate_bps',p_commission_rate_bps,'provider_client_commission_rate_bps',p_provider_client_commission_rate_bps,'reason',btrim(p_reason)),repeat('0',64));
 insert into public.event_outbox(aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values('mission_commission_rule',id::text,'MissionCommissionRuleProposedV2',p_correlation_id,r,'mission_commission_rule.proposed:'||id::text);
 perform private.finish_admin_command('finance.mission_commission.rule.propose',p_idempotency_key,a,r);
 return r;
end$$;

-- A second governor decides; the author may only decide during an active single-admin bootstrap (audited).
create function public.decide_mission_commission_rule_v2(
 p_rule_version_id uuid,p_content_hash text,p_approve boolean,p_reason text,p_idempotency_key text,
 p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare a uuid:=auth.uid(); v public.mission_commission_rule_versions%rowtype; h text; r jsonb; eff timestamptz; self boolean;
begin
 if not private.mission_commission_write_access(a) then raise exception 'MISSION_COMMISSION_RULE_DENIED' using errcode='42501'; end if;
 if p_rule_version_id is null or p_approve is null or length(btrim(coalesce(p_reason,''))) not between 10 and 1000
  or length(coalesce(p_idempotency_key,'')) not between 8 and 200 then raise exception 'INVALID_MISSION_COMMISSION_DECISION' using errcode='22023'; end if;
 h:=private.canonical_request_hash(jsonb_build_object('rule',p_rule_version_id,'hash',p_content_hash,'approve',p_approve,'reason',btrim(p_reason)));
 r:=private.begin_admin_command('finance.mission_commission.rule.decide',p_idempotency_key,h,a); if r is not null then return r; end if;
 perform pg_advisory_xact_lock(hashtextextended('mission-commission-rule',0));
 select * into v from public.mission_commission_rule_versions where id=p_rule_version_id for share;
 if not found or v.content_hash is distinct from p_content_hash then raise exception 'MISSION_COMMISSION_RULE_STALE' using errcode='PT409'; end if;
 if exists(select 1 from public.mission_commission_rule_decisions where rule_version_id=v.id) then raise exception 'MISSION_COMMISSION_RULE_ALREADY_DECIDED' using errcode='55000'; end if;
 self:=v.proposed_by=a;
 perform private.assert_independent_review_v1(array[v.proposed_by],a,'MISSION_COMMISSION_INDEPENDENT_REVIEW_REQUIRED','mission_commission_rule',v.id::text);
 -- Never retroactive: an approval takes effect at the later of the requested date and the decision.
 eff:=case when p_approve then greatest(v.effective_from,clock_timestamp()) end;
 insert into public.mission_commission_rule_decisions(rule_version_id,decision,effective_at,reason,decided_by,self_approved_in_bootstrap)
 values(v.id,case when p_approve then 'APPROVED' else 'REJECTED' end,eff,btrim(p_reason),a,self);
 r:=jsonb_build_object('outcome',case when p_approve then 'MISSION_COMMISSION_RULE_APPROVED' else 'MISSION_COMMISSION_RULE_REJECTED' end,
  'rule_version_id',v.id,'version',v.version,'effective_at',eff);
 insert into public.audit_events(actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(a,'USER',case when p_approve then 'finance.mission_commission.rule.approved' else 'finance.mission_commission.rule.rejected' end,
  'mission_commission_rule',v.id::text,p_correlation_id,jsonb_build_object('version',v.version,'effective_at',eff,'reason',btrim(p_reason),'self_approved_in_bootstrap',self),repeat('0',64));
 insert into public.event_outbox(aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values('mission_commission_rule',v.id::text,case when p_approve then 'MissionCommissionRuleApprovedV2' else 'MissionCommissionRuleRejectedV2' end,p_correlation_id,r,'mission_commission_rule.decided:'||v.id::text);
 perform private.finish_admin_command('finance.mission_commission.rule.decide',p_idempotency_key,a,r);
 return r;
end$$;

-- Allocates the commission of one confirmed mission payment; version frozen at paid_at; idempotent per payment.
create function public.allocate_mission_commission_v2(
 p_payment_evidence_id uuid,p_franchise_id uuid,p_price_ex_tax_minor bigint,p_fees jsonb,p_idempotency_key text,
 p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare a uuid:=auth.uid(); p public.direct_client_provider_payments%rowtype; rule uuid; cats text[]; attribution jsonb; calc jsonb;
 fees bigint:=0; fee jsonb; n integer:=0; h text; r jsonb; alloc uuid; inviter uuid;
begin
 if not private.mission_commission_write_access(a) then raise exception 'MISSION_COMMISSION_ALLOCATION_DENIED' using errcode='42501'; end if;
 if p_payment_evidence_id is null or p_price_ex_tax_minor is null or p_price_ex_tax_minor<=0
  or jsonb_typeof(coalesce(p_fees,'[]'::jsonb))<>'array' or jsonb_array_length(coalesce(p_fees,'[]'::jsonb))>50
  or length(coalesce(p_idempotency_key,'')) not between 8 and 200 then raise exception 'INVALID_MISSION_COMMISSION_ALLOCATION' using errcode='22023'; end if;
 h:=private.canonical_request_hash(jsonb_build_object('payment',p_payment_evidence_id,'franchise',p_franchise_id,'price',p_price_ex_tax_minor,'fees',coalesce(p_fees,'[]'::jsonb)));
 r:=private.begin_admin_command('finance.mission_commission.allocate',p_idempotency_key,h,a); if r is not null then return r; end if;
 select * into p from public.direct_client_provider_payments where id=p_payment_evidence_id for share;
 if not found or p.mission_id is null or p.confirmation_status<>'CONFIRMED' or p_price_ex_tax_minor>p.declared_paid_minor then
  raise exception 'INVALID_MISSION_COMMISSION_ALLOCATION' using errcode='22023';
 end if;
 -- Serializes every allocation of this client so the one-time introduction bonus is decided once.
 perform pg_advisory_xact_lock(hashtextextended('mission-commission-client:'||p.client_organization_id::text,0));
 if exists(select 1 from public.mission_commission_allocations where payment_evidence_id=p.id) then raise exception 'MISSION_COMMISSION_ALREADY_ALLOCATED' using errcode='23505'; end if;
 rule:=private.mission_commission_rule_at_v2(p.paid_at);
 if rule is null then raise exception 'MISSION_COMMISSION_NO_RULE_AT_PAYMENT' using errcode='22023'; end if;
 select fee_categories into cats from public.mission_commission_rule_versions where id=rule;
 for fee in select value from jsonb_array_elements(coalesce(p_fees,'[]'::jsonb)) loop
  if jsonb_typeof(fee)<>'object' or not (fee->>'category'=any(cats)) or coalesce(fee->>'amount_minor','')!~'^[1-9]\d{0,15}$'
   or length(btrim(coalesce(fee->>'reference',''))) not between 3 and 200 then raise exception 'INVALID_MISSION_COMMISSION_FEE' using errcode='22023'; end if;
  fees:=fees+(fee->>'amount_minor')::bigint;
 end loop;
 attribution:=private.mission_commission_case_v2(p_franchise_id,p.client_organization_id,p.provider_organization_id);
 inviter:=(attribution->>'inviting_provider_organization_id')::uuid;
 calc:=private.mission_commission_compute_v2(rule,attribution->>'case_code',p_price_ex_tax_minor,fees);
 insert into public.mission_commission_allocations(payment_evidence_id,mission_id,franchise_id,client_organization_id,provider_organization_id,inviting_provider_organization_id,
  case_code,rule_version_id,rule_snapshot,attribution_snapshot,commission_rate_bps,price_ex_tax_minor,commission_minor,fees_minor,net_commission_minor,subcontractor_minor,currency,paid_at,correlation_id,created_by)
 values(p.id,p.mission_id,(attribution->>'franchise_id')::uuid,p.client_organization_id,p.provider_organization_id,inviter,attribution->>'case_code',rule,private.mission_commission_rule_json_v2(rule),attribution,
  (calc->>'commission_rate_bps')::integer,p_price_ex_tax_minor,(calc->>'commission_minor')::bigint,fees,(calc->>'net_commission_minor')::bigint,(calc->>'subcontractor_minor')::bigint,p.currency,p.paid_at,p_correlation_id,a)
 returning id into alloc;
 if inviter is not null then
  insert into public.mission_commission_introduction_bonuses(client_organization_id,inviting_provider_organization_id,allocation_id) values(p.client_organization_id,inviter,alloc);
 end if;
 for fee in select value from jsonb_array_elements(coalesce(p_fees,'[]'::jsonb)) loop
  n:=n+1;
  insert into public.mission_commission_fee_lines(allocation_id,line_no,category,amount_minor,reference) values(alloc,n,fee->>'category',(fee->>'amount_minor')::bigint,btrim(fee->>'reference'));
 end loop;
 insert into public.mission_commission_ledger_entries(allocation_id,beneficiary_code,numerator,denominator,amount_minor,rounding_adjustment_minor,currency)
 select alloc,s->>'beneficiary_code',(s->>'numerator')::integer,(s->>'denominator')::integer,(s->>'amount_minor')::bigint,(s->>'rounding_adjustment_minor')::integer,p.currency
 from jsonb_array_elements(calc->'shares') s;
 r:=jsonb_build_object('outcome','MISSION_COMMISSION_ALLOCATED','allocation_id',alloc,'case_code',attribution->>'case_code','rule_version_id',rule,
  'commission_minor',calc->'commission_minor','net_commission_minor',calc->'net_commission_minor','subcontractor_minor',calc->'subcontractor_minor','shares',calc->'shares');
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(p.provider_organization_id,a,'USER','finance.mission_commission.allocated','mission_commission_allocation',alloc::text,p_correlation_id,
  jsonb_build_object('case_code',attribution->>'case_code','rule_version_id',rule,'net_commission_minor',calc->'net_commission_minor','introduction_bonus',inviter is not null),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values(p.provider_organization_id,'mission_commission_allocation',alloc::text,'MissionCommissionAllocatedV2',p_correlation_id,r,'mission_commission.allocated:'||p.id::text);
 perform private.finish_admin_command('finance.mission_commission.allocate',p_idempotency_key,a,r);
 return r;
end$$;

-- Subcontractor invites its own client ("Inviter mon client"). Only the token hash is stored.
create function public.invite_provider_client_v1(
 p_provider_organization_id uuid,p_invitation_id uuid,p_contact_email text,p_locale text,p_token_hash text,p_idempotency_key text,
 p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare a uuid:=auth.uid(); email text:=lower(btrim(coalesce(p_contact_email,''))); h text; r jsonb;
begin
 if a is null or not private.has_org_role(p_provider_organization_id,array['PROVIDER_OWNER','PROVIDER_MANAGER'],a) then raise exception 'PROVIDER_CLIENT_INVITATION_DENIED' using errcode='42501'; end if;
 if auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'PROVIDER_CLIENT_INVITATION_MFA_REQUIRED' using errcode='42501'; end if;
 if p_invitation_id is null or length(email)>320 or email!~'^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or p_locale is null or p_locale not in('fr','ar')
  or coalesce(p_token_hash,'')!~'^[0-9a-f]{64}$' or length(coalesce(p_idempotency_key,'')) not between 8 and 200
  or not exists(select 1 from public.organizations where id=p_provider_organization_id and status='ACTIVE')
 then raise exception 'PROVIDER_CLIENT_INVITATION_INVALID' using errcode='22023'; end if;
 h:=private.canonical_request_hash(jsonb_build_object('provider',p_provider_organization_id,'invitation',p_invitation_id,'email',email,'locale',p_locale,'token',p_token_hash));
 r:=private.begin_contract_command(p_provider_organization_id,'provider.client.invitation.create',p_idempotency_key,h,a); if r is not null then return r; end if;
 if (select count(*) from public.provider_client_invitations where provider_organization_id=p_provider_organization_id and created_at>clock_timestamp()-interval '1 day')>=50 then
  raise exception 'PROVIDER_CLIENT_INVITATION_RATE_LIMITED' using errcode='54000';
 end if;
 update public.provider_client_invitations set status='EXPIRED' where provider_organization_id=p_provider_organization_id and contact_email=email and status='QUEUED' and expires_at<=clock_timestamp();
 if exists(select 1 from public.provider_client_invitations where provider_organization_id=p_provider_organization_id and contact_email=email and status='QUEUED') then
  raise exception 'PROVIDER_CLIENT_INVITATION_ALREADY_PENDING' using errcode='23505';
 end if;
 insert into public.provider_client_invitations(id,provider_organization_id,contact_email,locale,invited_by) values(p_invitation_id,p_provider_organization_id,email,p_locale,a);
 insert into private.provider_client_invitation_tokens(invitation_id,token_hash) values(p_invitation_id,p_token_hash);
 r:=jsonb_build_object('outcome','PROVIDER_CLIENT_INVITATION_QUEUED','invitation_id',p_invitation_id);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(p_provider_organization_id,a,'USER','provider.client.invitation.queued','provider_client_invitation',p_invitation_id::text,p_correlation_id,jsonb_build_object('locale',p_locale,'economic_grant',false),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values(p_provider_organization_id,'provider_client_invitation',p_invitation_id::text,'ProviderClientInvitationQueuedV1',p_correlation_id,
  jsonb_build_object('invitation_id',p_invitation_id,'locale',p_locale),'provider-client-invitation:'||p_invitation_id::text);
 perform private.finish_contract_command(p_provider_organization_id,'provider.client.invitation.create',p_idempotency_key,r);
 return r;
end$$;

-- The invited client accepts with the token; the origin is recorded once and never changes.
create function public.accept_provider_client_invitation_v1(
 p_invitation_id uuid,p_token_hash text,p_client_organization_id uuid,p_idempotency_key text,
 p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare a uuid:=auth.uid(); i public.provider_client_invitations%rowtype; previous public.provider_client_referrals%rowtype; h text; r jsonb;
begin
 if a is null or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'PROVIDER_CLIENT_INVITATION_MFA_REQUIRED' using errcode='42501'; end if;
 select * into i from public.provider_client_invitations where id=p_invitation_id for update;
 if not found or not exists(select 1 from private.provider_client_invitation_tokens t where t.invitation_id=i.id and t.token_hash=p_token_hash)
  or i.status not in('QUEUED','REGISTERED') or (i.status='QUEUED' and i.expires_at<=clock_timestamp()) then raise exception 'PROVIDER_CLIENT_INVITATION_INVALID' using errcode='22023'; end if;
 if p_client_organization_id is null or p_client_organization_id=i.provider_organization_id
  or not private.has_org_role(p_client_organization_id,array['CLIENT_OWNER','CLIENT_ADMIN'],a)
  or not exists(select 1 from public.organizations where id=p_client_organization_id and status='ACTIVE') then raise exception 'PROVIDER_CLIENT_INVITATION_TARGET_DENIED' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended('provider-client-origin:'||p_client_organization_id::text,0));
 h:=private.canonical_request_hash(jsonb_build_object('invitation',i.id,'token_hash',p_token_hash,'client',p_client_organization_id));
 r:=private.begin_contract_command(p_client_organization_id,'provider.client.invitation.accept',p_idempotency_key,h,a); if r is not null then return r; end if;
 select * into previous from public.provider_client_referrals where client_organization_id=p_client_organization_id;
 if (previous.invitation_id is not null and previous.invitation_id<>i.id) or exists(select 1 from public.provider_client_referrals where invitation_id=i.id and client_organization_id<>p_client_organization_id) then
  raise exception 'PROVIDER_CLIENT_ORIGIN_ALREADY_RECORDED' using errcode='23505';
 end if;
 r:=jsonb_build_object('outcome','PROVIDER_CLIENT_REFERRAL_REGISTERED','invitation_id',i.id,'client_organization_id',p_client_organization_id);
 if previous.invitation_id is null then
  insert into public.provider_client_referrals(invitation_id,provider_organization_id,client_organization_id,accepted_by) values(i.id,i.provider_organization_id,p_client_organization_id,a);
  update public.provider_client_invitations set status='REGISTERED',registered_at=clock_timestamp() where id=i.id;
  insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(p_client_organization_id,a,'USER','provider.client.referral_registered','provider_client_invitation',i.id::text,p_correlation_id,
   jsonb_build_object('provider_organization_id',i.provider_organization_id,'role_grant',false),repeat('0',64));
  insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
  values(p_client_organization_id,'provider_client_invitation',i.id::text,'ProviderClientReferralRegisteredV1',p_correlation_id,r,'provider-client-referral:'||i.id::text);
 end if;
 perform private.finish_contract_command(p_client_organization_id,'provider.client.invitation.accept',p_idempotency_key,r);
 return r;
end$$;

-- Admin screen read model: active version, history and a server-computed example per case.
create function public.get_mission_commission_rules_v2(p_example_price_minor bigint default 1000000,p_example_fees_minor bigint default 30000) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare active uuid; examples jsonb:='[]'; k text;
begin
 if not private.mission_commission_read_access(auth.uid()) then raise exception 'MISSION_COMMISSION_RULE_READ_DENIED' using errcode='42501'; end if;
 if p_example_price_minor is null or p_example_price_minor not between 1 and 100000000000 or p_example_fees_minor is null or p_example_fees_minor<0 then
  raise exception 'INVALID_MISSION_COMMISSION_EXAMPLE' using errcode='22023';
 end if;
 active:=private.mission_commission_rule_at_v2(clock_timestamp());
 if active is not null then
  foreach k in array array['A','B','C','D','E','F','F_FRANCHISE','PRIME','PRIME_FRANCHISE'] loop
   examples:=examples||jsonb_build_array(private.mission_commission_compute_v2(active,k,p_example_price_minor,p_example_fees_minor));
  end loop;
 end if;
 return jsonb_build_object(
  'active',case when active is null then null else private.mission_commission_rule_json_v2(active) end,
  'example',jsonb_build_object('price_ex_tax_minor',p_example_price_minor,'fees_minor',p_example_fees_minor,'cases',examples),
  'can_write',private.mission_commission_write_access(auth.uid()),
  'versions',coalesce((select jsonb_agg(private.mission_commission_rule_json_v2(v.id) order by v.version desc) from public.mission_commission_rule_versions v),'[]'::jsonb));
end$$;

-- Seed V2 (adopted by Jalil-NEOXA 2026-12-06; Mme Asma-Matricia validation pending, rates stay administrable).
do $$
declare id uuid; h text;
begin
 h:=encode(extensions.digest('MISSION_COMMISSION_RULE_V2_SEED_2026-12-06','sha256'),'hex');
 insert into public.mission_commission_rule_versions(version,commission_rate_bps,provider_client_commission_rate_bps,fee_categories,commission_rounding,rounding_policy,vat_treatment,effective_from,reason,content_hash,proposed_by)
 values(1,2000,1000,array['PAYMENT_FEE','MISSION_REFUND','MISSION_CREDIT_NOTE'],'HALF_UP','LARGEST_REMAINDER_SHARE_DESC_THEN_FRANCHISEE_NEOXA_ASMA_PROVIDER','EXCLUDED_FROM_SPLIT',
  '2026-12-06 00:00:00+01','Règle de commission missions V2 adoptée par Jalil-NEOXA le 2026-12-06 ; validation Mme Asma-Matricia en attente',h,null)
 returning mission_commission_rule_versions.id into id;
 insert into public.mission_commission_rule_cases(rule_version_id,case_code,franchisee_numerator,neoxa_jalil_numerator,asma_matricia_numerator,inviting_provider_numerator,denominator) values
  (id,'A',1,1,1,0,3),(id,'B',2,5,5,0,12),(id,'C',2,5,5,0,12),(id,'D',0,1,1,0,2),(id,'E',1,1,0,0,2),
  (id,'F',0,1,1,0,2),(id,'F_FRANCHISE',2,5,5,0,12),(id,'PRIME',0,5,5,2,12),(id,'PRIME_FRANCHISE',2,4,4,2,12);
 insert into public.mission_commission_rule_decisions(rule_version_id,decision,effective_at,reason,decided_by)
 values(id,'APPROVED','2026-12-06 00:00:00+01','Seed de migration : décision Jalil-NEOXA du 2026-12-06',null);
end$$;
-- Run the deferred completeness check now so the following DDL is allowed in this transaction.
set constraints public.mission_commission_rule_complete immediate;
set constraints public.mission_commission_rule_complete deferred;

alter table public.mission_commission_rule_versions enable row level security;
alter table public.mission_commission_rule_cases enable row level security;
alter table public.mission_commission_rule_decisions enable row level security;
alter table public.mission_commission_allocations enable row level security;
alter table public.mission_commission_introduction_bonuses enable row level security;
alter table public.mission_commission_fee_lines enable row level security;
alter table public.mission_commission_ledger_entries enable row level security;
alter table public.provider_client_invitations enable row level security;
alter table public.provider_client_referrals enable row level security;
revoke all on public.mission_commission_rule_versions,public.mission_commission_rule_cases,public.mission_commission_rule_decisions,
 public.mission_commission_allocations,public.mission_commission_introduction_bonuses,public.mission_commission_fee_lines,public.mission_commission_ledger_entries,
 public.provider_client_invitations,public.provider_client_referrals from public,anon,authenticated,service_role;
grant select on public.mission_commission_rule_versions,public.mission_commission_rule_cases,public.mission_commission_rule_decisions,
 public.mission_commission_allocations,public.mission_commission_introduction_bonuses,public.mission_commission_fee_lines,public.mission_commission_ledger_entries,
 public.provider_client_invitations,public.provider_client_referrals to authenticated;
create policy mission_commission_rule_versions_read on public.mission_commission_rule_versions for select to authenticated using(private.mission_commission_read_access(auth.uid()));
create policy mission_commission_rule_cases_read on public.mission_commission_rule_cases for select to authenticated using(private.mission_commission_read_access(auth.uid()));
create policy mission_commission_rule_decisions_read on public.mission_commission_rule_decisions for select to authenticated using(private.mission_commission_read_access(auth.uid()));
-- A franchise sees only its own allocations; clients and providers never see the commission split.
create policy mission_commission_allocations_read on public.mission_commission_allocations for select to authenticated
 using(private.mission_commission_read_access(auth.uid()) or (franchise_id is not null and private.franchise_access(franchise_id)));
create policy mission_commission_bonuses_read on public.mission_commission_introduction_bonuses for select to authenticated using(private.mission_commission_read_access(auth.uid()));
create policy mission_commission_fee_lines_read on public.mission_commission_fee_lines for select to authenticated
 using(exists(select 1 from public.mission_commission_allocations x where x.id=allocation_id));
create policy mission_commission_ledger_read on public.mission_commission_ledger_entries for select to authenticated
 using(exists(select 1 from public.mission_commission_allocations x where x.id=allocation_id));
-- Invitations: the inviting provider's members and platform finance; referrals: both parties and platform finance.
create policy provider_client_invitations_read on public.provider_client_invitations for select to authenticated
 using(private.is_active_org_member(provider_organization_id) or private.mission_commission_read_access(auth.uid()));
create policy provider_client_referrals_read on public.provider_client_referrals for select to authenticated
 using(private.is_active_org_member(provider_organization_id) or private.is_active_org_member(client_organization_id) or private.mission_commission_read_access(auth.uid()));

revoke all on function private.prevent_mission_commission_change(),private.assert_mission_commission_ledger_total(),private.assert_mission_commission_rule_complete(),
 private.mission_commission_read_access(uuid),private.mission_commission_write_access(uuid),private.mission_commission_rule_at_v2(timestamptz),
 private.mission_commission_split_v2(bigint,integer,integer,integer,integer,integer),private.mission_commission_case_v2(uuid,uuid,uuid),private.mission_commission_rule_json_v2(uuid),
 private.mission_commission_compute_v2(uuid,text,bigint,bigint),private.mission_commission_valid_cases_v2(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.mission_commission_read_access(uuid) to authenticated;
revoke all on function public.propose_mission_commission_rule_v2(integer,integer,jsonb,text[],timestamptz,text,text,uuid),
 public.decide_mission_commission_rule_v2(uuid,text,boolean,text,text,uuid),
 public.allocate_mission_commission_v2(uuid,uuid,bigint,jsonb,text,uuid),
 public.invite_provider_client_v1(uuid,uuid,text,text,text,text,uuid),
 public.accept_provider_client_invitation_v1(uuid,text,uuid,text,uuid),
 public.get_mission_commission_rules_v2(bigint,bigint) from public,anon,service_role;
grant execute on function public.propose_mission_commission_rule_v2(integer,integer,jsonb,text[],timestamptz,text,text,uuid),
 public.decide_mission_commission_rule_v2(uuid,text,boolean,text,text,uuid),
 public.allocate_mission_commission_v2(uuid,uuid,bigint,jsonb,text,uuid),
 public.invite_provider_client_v1(uuid,uuid,text,text,text,text,uuid),
 public.accept_provider_client_invitation_v1(uuid,text,uuid,text,uuid),
 public.get_mission_commission_rules_v2(bigint,bigint) to authenticated;
