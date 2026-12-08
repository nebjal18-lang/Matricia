-- Conflits de brouillon d'assistant franchise : code métier PT409 au lieu de 40001
-- (40001 = échec de sérialisation, relancé automatiquement par clients et pools).
-- Corps identiques à 20261206120000 hormis le code d'erreur.

create or replace function public.save_franchise_wizard_draft_v1(p_franchise_id uuid,p_wizard_kind text,p_step_index integer,p_payload jsonb,p_row_version integer default null)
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
  if p_row_version is not null then raise exception 'FRANCHISE_WIZARD_DRAFT_CONFLICT' using errcode='PT409';end if;
  insert into public.franchise_wizard_drafts(franchise_id,user_id,wizard_kind,step_index,payload)
  values(p_franchise_id,a,p_wizard_kind,p_step_index,p_payload) returning * into d;
  insert into public.audit_events(actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(a,'USER','franchise_wizard.started','franchise_wizard_draft',d.id::text,extensions.gen_random_uuid(),jsonb_build_object('franchise_id',p_franchise_id,'wizard_kind',p_wizard_kind),repeat('0',64));
 else
  if p_row_version is distinct from d.row_version then raise exception 'FRANCHISE_WIZARD_DRAFT_CONFLICT' using errcode='PT409';end if;
  update public.franchise_wizard_drafts set step_index=p_step_index,payload=p_payload,row_version=d.row_version+1,updated_at=clock_timestamp(),expires_at=clock_timestamp()+interval '30 days'
  where id=d.id returning * into d;
 end if;
 return jsonb_build_object('id',d.id,'row_version',d.row_version,'step_index',d.step_index,'updated_at',d.updated_at);
end$$;

-- Close the caller's draft: DISCARDED when abandoned, COMPLETED after the governed command succeeded.
create or replace function public.close_franchise_wizard_draft_v1(p_draft_id uuid,p_row_version integer,p_outcome text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare a uuid:=auth.uid();d public.franchise_wizard_drafts%rowtype;
begin
 if a is null then raise exception 'AUTHENTICATION_REQUIRED' using errcode='42501';end if;
 if p_outcome not in('COMPLETED','DISCARDED') then raise exception 'FRANCHISE_WIZARD_DRAFT_INVALID' using errcode='22023';end if;
 select * into d from public.franchise_wizard_drafts where id=p_draft_id and user_id=a for update;
 if not found or not private.franchise_access(d.franchise_id,a) then raise exception 'FRANCHISE_WIZARD_DENIED' using errcode='42501';end if;
 if d.status<>'OPEN' then return jsonb_build_object('id',d.id,'status',d.status,'replayed',true);end if;
 if p_row_version is distinct from d.row_version then raise exception 'FRANCHISE_WIZARD_DRAFT_CONFLICT' using errcode='PT409';end if;
 update public.franchise_wizard_drafts set status=p_outcome,row_version=d.row_version+1,updated_at=clock_timestamp() where id=d.id returning * into d;
 insert into public.audit_events(actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(a,'USER',case p_outcome when 'COMPLETED' then 'franchise_wizard.completed' else 'franchise_wizard.discarded' end,'franchise_wizard_draft',d.id::text,extensions.gen_random_uuid(),jsonb_build_object('franchise_id',d.franchise_id,'wizard_kind',d.wizard_kind),repeat('0',64));
 return jsonb_build_object('id',d.id,'status',d.status,'replayed',false);
end$$;

revoke all on function public.save_franchise_wizard_draft_v1(uuid,text,integer,jsonb,integer) from public,anon,service_role;
revoke all on function public.close_franchise_wizard_draft_v1(uuid,integer,text) from public,anon,service_role;
grant execute on function public.save_franchise_wizard_draft_v1(uuid,text,integer,jsonb,integer) to authenticated;
grant execute on function public.close_franchise_wizard_draft_v1(uuid,integer,text) to authenticated;
