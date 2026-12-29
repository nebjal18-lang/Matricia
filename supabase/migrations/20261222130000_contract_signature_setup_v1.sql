-- Screen support for preparing a contract signature: who may sign, what is already recorded.
-- The envelope, signer and authority rules stay in the existing functions; nothing here bypasses them.
begin;

create function private.contract_signature_side_roles_v1(p_side text) returns text[]
language sql immutable set search_path=pg_catalog as $$
  select case when p_side='CLIENT' then array['CLIENT_OWNER','CLIENT_ADMIN'] else array['PROVIDER_OWNER','PROVIDER_MANAGER'] end
$$;

create function public.get_contract_signature_setup_v1(p_contract_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare
  a uuid:=auth.uid(); c public.contracts%rowtype; v public.contract_versions%rowtype; e public.signature_envelopes%rowtype;
  p private.contract_signature_policy_versions_v1%rowtype; cfg public.signature_provider_configs%rowtype;
  side text; policy jsonb; reason text; signers jsonb; candidates jsonb:='[]'::jsonb;
begin
  select * into c from public.contracts where id=p_contract_id;
  if a is not null and c.id is not null then
    if private.has_org_role(c.client_organization_id,private.contract_signature_side_roles_v1('CLIENT'),a) then side:='CLIENT';
    elsif private.has_org_role(c.provider_organization_id,private.contract_signature_side_roles_v1('PROVIDER'),a) then side:='PROVIDER';
    end if;
  end if;
  if side is null then raise exception 'SIGNATURE_SETUP_DENIED' using errcode='42501'; end if;
  select * into v from public.contract_versions where contract_id=c.id and version=c.current_version;
  begin
    p:=private.require_contract_signature_policy_v1('CONTRACT');
    select * into cfg from public.signature_provider_configs where id=p.provider_config_id;
    policy:=jsonb_build_object('providerCode',cfg.provider_code,'environment',cfg.environment,'level',p.minimum_level);
  exception when sqlstate '55000' then
    reason:=sqlerrm;
  end;
  select * into e from public.signature_envelopes where contract_id=c.id and contract_version_id=v.id and amendment_id is null
    and status in('DRAFT','READY_FOR_SIGNATURE','SENT','PARTIALLY_SIGNED','SIGNED') order by envelope_version desc limit 1;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id',s.id,'userId',s.signer_user_id,
      'side',case when s.organization_id=c.client_organization_id then 'CLIENT' else 'PROVIDER' end,
      'name',coalesce(nullif(btrim(up.display_name),''),'—'),
      'authorized',exists(select 1 from public.signature_signer_authorities q where q.signer_id=s.id and q.status='ACTIVE' and q.revoked_at is null
        and not exists(select 1 from public.signature_authority_revocations_v1 r where r.authority_id=q.id)
        and current_date between q.valid_from and coalesce(q.valid_until,'infinity'::date))
    ) order by s.signing_order),'[]'::jsonb) into signers
  from public.signature_signers s left join public.user_profiles up on up.id=s.signer_user_id where s.envelope_id=e.id;
  -- Only the client, who owns the envelope, chooses signers: names and roles, never e-mail addresses.
  if side='CLIENT' then
    select coalesce(jsonb_agg(jsonb_build_object('userId',m.user_id,'side',x.side,'name',coalesce(nullif(btrim(up.display_name),''),'—')) order by x.side,up.display_name),'[]'::jsonb) into candidates
    from (values('CLIENT',c.client_organization_id),('PROVIDER',c.provider_organization_id)) as x(side,organization_id)
    join public.organization_memberships m on m.organization_id=x.organization_id
    join auth.users u on u.id=m.user_id and u.email_confirmed_at is not null
    left join public.user_profiles up on up.id=m.user_id
    where private.has_org_role(x.organization_id,private.contract_signature_side_roles_v1(x.side),m.user_id);
  end if;
  return jsonb_build_object(
    'side',side,'contractId',c.id,'contractStatus',c.status,'contractVersionId',v.id,'versionNumber',v.version,
    'priceMinor',v.price_minor::text,'currency',v.currency,'policy',policy,'reason',reason,
    'envelope',case when e.id is null then null else jsonb_build_object('id',e.id,'status',e.status) end,
    'signers',signers,'candidates',candidates);
end$$;

-- The client cannot read the other party's accounts, so the e-mail fingerprint is computed here.
create function public.add_contract_signature_signer_v1(p_envelope_id uuid,p_side text,p_signer_user_id uuid,p_idempotency_key text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare
  a uuid:=auth.uid(); e public.signature_envelopes%rowtype; c public.contracts%rowtype; organization uuid; role text; mail text;
begin
  select * into e from public.signature_envelopes where id=p_envelope_id and amendment_id is null;
  select * into c from public.contracts where id=e.contract_id;
  if a is null or e.id is null or not private.has_org_role(c.client_organization_id,private.contract_signature_side_roles_v1('CLIENT'),a)
    then raise exception 'SIGNATURE_SIGNER_ADD_DENIED' using errcode='42501'; end if;
  if p_side is null or p_side not in('CLIENT','PROVIDER') then raise exception 'INVALID_SIGNATURE_SIGNER' using errcode='22023'; end if;
  organization:=case when p_side='CLIENT' then c.client_organization_id else c.provider_organization_id end;
  select x.code into role from unnest(private.contract_signature_side_roles_v1(p_side)) as x(code)
    where private.has_org_role(organization,array[x.code],p_signer_user_id) limit 1;
  select lower(btrim(u.email)) into mail from auth.users u where u.id=p_signer_user_id and u.email_confirmed_at is not null;
  if role is null or mail is null then raise exception 'INVALID_SIGNATURE_SIGNER' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('signature-signer:'||e.id::text,0));
  if exists(select 1 from public.signature_signers s where s.envelope_id=e.id and s.organization_id=organization and s.idempotency_key<>p_idempotency_key)
    then raise exception 'SIGNATURE_SIDE_ALREADY_HAS_SIGNER' using errcode='55000'; end if;
  return public.add_signature_signer(e.id,organization,p_signer_user_id,role,encode(extensions.digest(mail,'sha256'),'hex'),
    case when p_side='CLIENT' then 1 else 2 end,p_idempotency_key);
end$$;

revoke all on function private.contract_signature_side_roles_v1(text) from public,anon,authenticated,service_role;
revoke all on function public.get_contract_signature_setup_v1(uuid),public.add_contract_signature_signer_v1(uuid,text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.get_contract_signature_setup_v1(uuid),public.add_contract_signature_signer_v1(uuid,text,uuid,text) to authenticated;

commit;
