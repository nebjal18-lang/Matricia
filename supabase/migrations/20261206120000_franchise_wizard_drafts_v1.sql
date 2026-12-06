-- Franchise guided assistants: server-side drafts so a franchisee can leave an
-- assistant and resume it later. A draft belongs to one user inside one
-- franchise they can access; nobody else (including platform staff) reads it.
-- Drafts are working copies only: completing an assistant goes through the
-- existing governed commands, never through this table. Writes happen only
-- through the security definer functions below; clients hold no DML grant.
begin;

create table public.franchise_wizard_drafts(
 id uuid primary key default extensions.gen_random_uuid(),
 franchise_id uuid not null references public.franchises(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete cascade,
 wizard_kind text not null check(wizard_kind in('QUESTIONNAIRE','SERVICE','RULE','CSV_IMPORT','INVITE_CLIENT','INVITE_PROVIDER','FOLLOWUP','ACTIVATION','CORRECTIVE_PLAN')),
 step_index integer not null default 0 check(step_index between 0 and 19),
 payload jsonb not null default '{}'::jsonb check(jsonb_typeof(payload)='object' and pg_column_size(payload)<=262144),
 status text not null default 'OPEN' check(status in('OPEN','COMPLETED','DISCARDED')),
 row_version integer not null default 1 check(row_version>0),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default clock_timestamp()+interval '30 days'
);
create index franchise_wizard_drafts_owner_idx on public.franchise_wizard_drafts(user_id,franchise_id,status,updated_at desc);
-- One open draft per user, franchise and assistant kind: resuming is unambiguous.
create unique index franchise_wizard_drafts_one_open on public.franchise_wizard_drafts(user_id,franchise_id,wizard_kind) where status='OPEN';

alter table public.franchise_wizard_drafts enable row level security;
alter table public.franchise_wizard_drafts force row level security;
revoke all on public.franchise_wizard_drafts from public,anon,authenticated,service_role;
grant select on public.franchise_wizard_drafts to authenticated;

create policy franchise_wizard_drafts_owner_read on public.franchise_wizard_drafts for select to authenticated
 using (user_id=(select auth.uid()) and status='OPEN' and expires_at>clock_timestamp()
  and franchise_id=any(array(select private.accessible_franchise_ids_v1())));

-- Save (create or update) the caller's open draft. Optimistic concurrency via p_row_version:
-- null creates, otherwise it must match the stored version.
create function public.save_franchise_wizard_draft_v1(p_franchise_id uuid,p_wizard_kind text,p_step_index integer,p_payload jsonb,p_row_version integer default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare a uuid:=auth.uid();d public.franchise_wizard_drafts%rowtype;
begin
 if a is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501';end if;
 if p_franchise_id is null or not (p_franchise_id=any(array(select private.accessible_franchise_ids_v1(a)))) or not private.franchise_access(p_franchise_id,a) then
  raise exception 'FRANCHISE_WIZARD_DENIED' using errcode='42501';end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or pg_column_size(p_payload)>262144 or p_step_index is null or p_step_index not between 0 and 19 then
  raise exception 'FRANCHISE_WIZARD_DRAFT_INVALID' using errcode='22023';end if;
 select * into d from public.franchise_wizard_drafts where user_id=a and franchise_id=p_franchise_id and wizard_kind=p_wizard_kind and status='OPEN' for update;
 if not found then
  if p_row_version is not null then raise exception 'FRANCHISE_WIZARD_DRAFT_CONFLICT' using errcode='40001';end if;
  insert into public.franchise_wizard_drafts(franchise_id,user_id,wizard_kind,step_index,payload)
  values(p_franchise_id,a,p_wizard_kind,p_step_index,p_payload) returning * into d;
  insert into public.audit_events(actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(a,'USER','franchise_wizard.started','franchise_wizard_draft',d.id::text,extensions.gen_random_uuid(),jsonb_build_object('franchise_id',p_franchise_id,'wizard_kind',p_wizard_kind),repeat('0',64));
 else
  if p_row_version is distinct from d.row_version then raise exception 'FRANCHISE_WIZARD_DRAFT_CONFLICT' using errcode='40001';end if;
  update public.franchise_wizard_drafts set step_index=p_step_index,payload=p_payload,row_version=d.row_version+1,updated_at=clock_timestamp(),expires_at=clock_timestamp()+interval '30 days'
  where id=d.id returning * into d;
 end if;
 return jsonb_build_object('id',d.id,'row_version',d.row_version,'step_index',d.step_index,'updated_at',d.updated_at);
end$$;

-- Close the caller's draft: DISCARDED when abandoned, COMPLETED after the governed command succeeded.
create function public.close_franchise_wizard_draft_v1(p_draft_id uuid,p_row_version integer,p_outcome text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare a uuid:=auth.uid();d public.franchise_wizard_drafts%rowtype;
begin
 if a is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501';end if;
 if p_outcome not in('COMPLETED','DISCARDED') then raise exception 'FRANCHISE_WIZARD_DRAFT_INVALID' using errcode='22023';end if;
 select * into d from public.franchise_wizard_drafts where id=p_draft_id and user_id=a for update;
 if not found or not private.franchise_access(d.franchise_id,a) then raise exception 'FRANCHISE_WIZARD_DENIED' using errcode='42501';end if;
 if d.status<>'OPEN' then return jsonb_build_object('id',d.id,'status',d.status,'replayed',true);end if;
 if p_row_version is distinct from d.row_version then raise exception 'FRANCHISE_WIZARD_DRAFT_CONFLICT' using errcode='40001';end if;
 update public.franchise_wizard_drafts set status=p_outcome,row_version=d.row_version+1,updated_at=clock_timestamp() where id=d.id returning * into d;
 insert into public.audit_events(actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(a,'USER',case p_outcome when 'COMPLETED' then 'franchise_wizard.completed' else 'franchise_wizard.discarded' end,'franchise_wizard_draft',d.id::text,extensions.gen_random_uuid(),jsonb_build_object('franchise_id',d.franchise_id,'wizard_kind',d.wizard_kind),repeat('0',64));
 return jsonb_build_object('id',d.id,'status',d.status,'replayed',false);
end$$;

revoke all on function public.save_franchise_wizard_draft_v1(uuid,text,integer,jsonb,integer) from public,anon,service_role;
revoke all on function public.close_franchise_wizard_draft_v1(uuid,integer,text) from public,anon,service_role;
grant execute on function public.save_franchise_wizard_draft_v1(uuid,text,integer,jsonb,integer) to authenticated;
grant execute on function public.close_franchise_wizard_draft_v1(uuid,integer,text) to authenticated;

commit;
