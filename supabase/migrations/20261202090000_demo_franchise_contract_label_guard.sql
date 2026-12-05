-- Keep the existing immutable mandate history. Correct only future global demo
-- persona provisioning; a historical mislabeled row needs an audited remedy.
begin;

do $patch$
declare
  v_definition text;
  v_identity_anchor text := 'if lower(btrim(p_email)) is distinct from lower(v_email) then';
  v_new_guard text := $new_guard$
  -- DEMO_FRANCHISE_STRICT_IDENTITY_V2
  if not exists (
       select 1 from auth.users u
       where u.id = p_user_id
         and u.deleted_at is null
         and lower(u.email) = lower(btrim(p_email))
         and lower(u.email) ~ '^[^[:space:]@]+@[^[:space:]@]+[.](test|invalid)$'
         and u.raw_app_meta_data ->> 'matricia_demo' = 'true'
         and u.raw_app_meta_data ->> 'demo_persona' = 'franchise'
     ) then
    raise exception 'DEMO_FRANCHISE_PERSONA_REQUIRED' using errcode = '42501';
  end if;
$new_guard$;
  v_new_mode text := 'jsonb_build_object(''origin'', ''demo'', ''mode'', ''NON_CONTRACTUAL_DEMO'')';
  v_old_mode_pattern text := 'jsonb_build_object[(][[:space:]]*''origin''[[:space:]]*,[[:space:]]*''demo''[[:space:]]*,[[:space:]]*''mode''[[:space:]]*,[[:space:]]*''CONTRACTUAL''[[:space:]]*[)]';
begin
  if to_regprocedure('public.ensure_demo_franchise_persona_v1(uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text)') is null then
    raise exception 'DEMO_FRANCHISE_FUNCTION_MISSING' using errcode = '55000';
  end if;

  select pg_get_functiondef(
    'public.ensure_demo_franchise_persona_v1(uuid,uuid,uuid,uuid,uuid,uuid,uuid,text,text)'::regprocedure
  ) into v_definition;
  v_definition := replace(v_definition, E'\r\n', E'\n');

  if strpos(v_definition, 'DEMO_FRANCHISE_STRICT_IDENTITY_V2') = 0 then
    if strpos(v_definition, v_identity_anchor) = 0 then
      raise exception 'DEMO_FRANCHISE_EMAIL_ANCHOR_MISSING' using errcode = '55000';
    end if;
    v_definition := replace(v_definition, v_identity_anchor, v_new_guard || E'\n  ' || v_identity_anchor);
  end if;

  if strpos(v_definition, v_new_mode) = 0 then
    if v_definition !~ v_old_mode_pattern then
      raise exception 'DEMO_FRANCHISE_MODE_SOURCE_CHANGED' using errcode = '55000';
    end if;
    v_definition := regexp_replace(v_definition, v_old_mode_pattern, v_new_mode, 'g');
  end if;

  if v_definition ~ v_old_mode_pattern
     or strpos(v_definition, 'DEMO_FRANCHISE_STRICT_IDENTITY_V2') = 0
     or strpos(v_definition, v_new_mode) = 0 then
    raise exception 'DEMO_FRANCHISE_PATCH_INCOMPLETE' using errcode = '55000';
  end if;

  execute v_definition;
end;
$patch$;

do $patch$
declare
  v_definition text;
  v_identity_anchor text := 'insert into public.organizations(';
  v_new_guard text := $new_guard$
  -- DEMO_REGIONAL_STRICT_IDENTITY_V2
  perform 1 from auth.users u
   where u.id = p_user_id
     and u.deleted_at is null
     and lower(u.email) = lower(btrim(p_email))
     and lower(u.email) ~ '^[^[:space:]@]+@[^[:space:]@]+[.](test|invalid)$'
     and u.raw_app_meta_data ->> 'matricia_demo' = 'true'
     and u.raw_app_meta_data ->> 'demo_persona' = p_persona
     and u.raw_app_meta_data ->> 'demo_territory' = upper(btrim(p_territory_code))
     and u.raw_app_meta_data ->> 'demo_slot' = upper(btrim(p_slot))
   for key share;
  if not found then
    raise exception 'DEMO_REGIONAL_IDENTITY_MISMATCH' using errcode = '42501';
  end if;
$new_guard$;
begin
  if to_regprocedure('public.ensure_demo_regional_actor_v1(uuid,uuid,uuid,text,text,text,text,text)') is null then
    raise exception 'DEMO_REGIONAL_FUNCTION_MISSING' using errcode = '55000';
  end if;

  select pg_get_functiondef(
    'public.ensure_demo_regional_actor_v1(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  ) into v_definition;
  v_definition := replace(v_definition, E'\r\n', E'\n');

  if strpos(v_definition, 'DEMO_REGIONAL_STRICT_IDENTITY_V2') = 0 then
    if strpos(v_definition, v_identity_anchor) = 0 then
      raise exception 'DEMO_REGIONAL_INSERT_ANCHOR_MISSING' using errcode = '55000';
    end if;
    v_definition := replace(v_definition, v_identity_anchor, v_new_guard || E'\n  ' || v_identity_anchor);
  end if;

  if strpos(v_definition, 'DEMO_REGIONAL_STRICT_IDENTITY_V2') = 0 then
    raise exception 'DEMO_REGIONAL_PATCH_INCOMPLETE' using errcode = '55000';
  end if;

  execute v_definition;
end;
$patch$;

commit;
