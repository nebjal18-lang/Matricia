-- "Inviter mon client" delivery and acceptance, modelled on the franchise network invitation path:
-- the worker loads a queued invitation from its outbox event, sends the email, then records the send;
-- the recipient opens the link signed in with the invited address and accepts for a client organization it administers.

alter table public.provider_client_invitations
 add column sent_at timestamptz,
 add column opened_at timestamptz,
 add column provider_message_id text check(provider_message_id is null or length(btrim(provider_message_id)) between 3 and 200),
 add column delivery_mode text check(delivery_mode in('EXTERNAL','NON_CONTRACTUAL_DEMO')),
 add constraint provider_client_invitations_sent_evidence check((sent_at is null)=(provider_message_id is null) and (sent_at is null)=(delivery_mode is null));

create function public.load_provider_client_invitation_delivery_v1(p_outbox_id bigint,p_invitation_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare i public.provider_client_invitations%rowtype; name text;
begin
 if not exists(select 1 from public.event_outbox where id=p_outbox_id and aggregate_type='provider_client_invitation' and aggregate_id=p_invitation_id::text
  and event_type='ProviderClientInvitationQueuedV1' and payload->>'invitation_id'=p_invitation_id::text) then raise exception 'PROVIDER_CLIENT_EVENT_MISMATCH' using errcode='42501'; end if;
 select * into i from public.provider_client_invitations where id=p_invitation_id for update;
 if i.id is null then raise exception 'PROVIDER_CLIENT_INVITATION_NOT_FOUND' using errcode='P0002'; end if;
 if i.sent_at is not null or i.status='REGISTERED' then return jsonb_build_object('outcome','ALREADY_SENT','invitation_id',i.id); end if;
 if i.status<>'QUEUED' or i.expires_at<=clock_timestamp() or not exists(select 1 from public.organizations where id=i.provider_organization_id and status='ACTIVE') then
  update public.provider_client_invitations set status='EXPIRED' where id=i.id and status='QUEUED';
  return jsonb_build_object('outcome','CANCELLED','invitation_id',i.id);
 end if;
 select display_name into name from public.organizations where id=i.provider_organization_id;
 return jsonb_build_object('outcome','READY','invitation_id',i.id,'locale',i.locale,'contact_email',i.contact_email,'provider_name',name,'expires_at',i.expires_at,
  'token_hash',(select token_hash from private.provider_client_invitation_tokens where invitation_id=i.id));
end$$;

create function public.complete_provider_client_invitation_delivery_v1(p_outbox_id bigint,p_invitation_id uuid,p_provider_message_id text,p_delivery_mode text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare i public.provider_client_invitations%rowtype; env text; loaded jsonb;
begin
 if p_delivery_mode is null or p_delivery_mode not in('EXTERNAL','NON_CONTRACTUAL_DEMO') or length(btrim(coalesce(p_provider_message_id,''))) not between 3 and 200 then
  raise exception 'PROVIDER_CLIENT_DELIVERY_INVALID' using errcode='22023';
 end if;
 select environment into env from private.admin_execution_environment_v1 where singleton;
 if p_delivery_mode='NON_CONTRACTUAL_DEMO' and env is distinct from 'DEVELOPMENT' and env is distinct from 'STAGING' then raise exception 'PROVIDER_CLIENT_DEMO_FORBIDDEN' using errcode='42501'; end if;
 loaded:=public.load_provider_client_invitation_delivery_v1(p_outbox_id,p_invitation_id);
 select * into i from public.provider_client_invitations where id=p_invitation_id for update;
 if i.sent_at is not null then
  if i.provider_message_id is distinct from p_provider_message_id or i.delivery_mode is distinct from p_delivery_mode then raise exception 'PROVIDER_CLIENT_DELIVERY_MISMATCH' using errcode='22000'; end if;
  return jsonb_build_object('outcome','PROVIDER_CLIENT_INVITATION_SENT','invitation_id',i.id);
 end if;
 if loaded->>'outcome'<>'READY' then return jsonb_build_object('outcome','CANCELLED','invitation_id',i.id); end if;
 update public.provider_client_invitations set sent_at=clock_timestamp(),provider_message_id=btrim(p_provider_message_id),delivery_mode=p_delivery_mode where id=i.id;
 insert into public.audit_events(organization_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(i.provider_organization_id,'SERVICE','provider.client.invitation.sent','provider_client_invitation',i.id::text,extensions.gen_random_uuid(),jsonb_build_object('delivery_mode',p_delivery_mode),repeat('0',64));
 return jsonb_build_object('outcome','PROVIDER_CLIENT_INVITATION_SENT','invitation_id',i.id);
end$$;

-- The signed-in user must own the invited (confirmed) address and hold the token; the invitation must be sent and live.
create function private.provider_client_recipient_v1(p_invitation_id uuid,p_token_hash text) returns public.provider_client_invitations
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare i public.provider_client_invitations%rowtype; email text;
begin
 select lower(u.email) into email from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null;
 select * into i from public.provider_client_invitations x where x.id=p_invitation_id and lower(x.contact_email::text)=email
  and exists(select 1 from private.provider_client_invitation_tokens t where t.invitation_id=x.id and t.token_hash=p_token_hash);
 if i.id is null or auth.uid() is null then raise exception 'PROVIDER_CLIENT_RECIPIENT_DENIED' using errcode='42501'; end if;
 if i.sent_at is null or i.status not in('QUEUED','REGISTERED') or (i.status='QUEUED' and i.expires_at<=clock_timestamp()) then
  raise exception 'PROVIDER_CLIENT_INVITATION_INACTIVE' using errcode='55000';
 end if;
 return i;
end$$;

create function public.open_provider_client_invitation_v1(p_invitation_id uuid,p_token_hash text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare i public.provider_client_invitations%rowtype; options jsonb; name text;
begin
 perform 1 from public.provider_client_invitations where id=p_invitation_id for update;
 i:=private.provider_client_recipient_v1(p_invitation_id,p_token_hash);
 if i.opened_at is null then
  update public.provider_client_invitations set opened_at=clock_timestamp() where id=i.id;
  insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(i.provider_organization_id,auth.uid(),'USER','provider.client.invitation.opened','provider_client_invitation',i.id::text,extensions.gen_random_uuid(),'{}',repeat('0',64));
 end if;
 select display_name into name from public.organizations where id=i.provider_organization_id;
 select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'name',o.display_name) order by o.display_name,o.id),'[]') into options
 from public.organizations o where o.status='ACTIVE' and o.id<>i.provider_organization_id and private.has_org_role(o.id,array['CLIENT_OWNER','CLIENT_ADMIN'],auth.uid());
 return jsonb_build_object('invitation_id',i.id,'provider_name',name,'status',case when i.status='REGISTERED' then 'REGISTERED' else 'OPENED' end,
  'organizations',options,'expires_at',i.expires_at,'delivery_mode',i.delivery_mode);
end$$;

-- Acceptance now also requires the invited address and a sent invitation (replaces the earlier token-only check).
create or replace function public.accept_provider_client_invitation_v1(
 p_invitation_id uuid,p_token_hash text,p_client_organization_id uuid,p_idempotency_key text,
 p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare a uuid:=auth.uid(); i public.provider_client_invitations%rowtype; previous public.provider_client_referrals%rowtype; h text; r jsonb;
begin
 if a is null or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'PROVIDER_CLIENT_INVITATION_MFA_REQUIRED' using errcode='42501'; end if;
 perform 1 from public.provider_client_invitations where id=p_invitation_id for update;
 i:=private.provider_client_recipient_v1(p_invitation_id,p_token_hash);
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

revoke all on function private.provider_client_recipient_v1(uuid,text) from public,anon,authenticated,service_role;
revoke all on function public.load_provider_client_invitation_delivery_v1(bigint,uuid),public.complete_provider_client_invitation_delivery_v1(bigint,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.load_provider_client_invitation_delivery_v1(bigint,uuid),public.complete_provider_client_invitation_delivery_v1(bigint,uuid,text,text) to service_role;
revoke all on function public.open_provider_client_invitation_v1(uuid,text),public.accept_provider_client_invitation_v1(uuid,text,uuid,text,uuid) from public,anon,service_role;
grant execute on function public.open_provider_client_invitation_v1(uuid,text),public.accept_provider_client_invitation_v1(uuid,text,uuid,text,uuid) to authenticated;
notify pgrst,'reload schema';
