-- Profil société : détails d'entreprise optionnels (capital, chiffre d'affaires, sites, régions,
-- certifications, assurance) et domaines visés (library_codes).
--
-- Le profil est stocké tel quel dans client_profile_versions.profile_data ; sans contrôle, un client
-- pourrait y mettre n'importe quelle clé de n'importe quelle taille. Cette migration borne donc les
-- nouvelles clés : types, plages, listes fermées, clés inconnues refusées. Les champs restent
-- facultatifs : un profil existant reste valide, et le formulaire sous-traitant (qui partage la
-- fonction) n'est pas touché. Montants en unités mineures (centimes de dirham), jamais en flottant.
-- Rejouable (create or replace).
create or replace function private.validate_client_profile_details_v1(p_profile jsonb)
returns void
language plpgsql
stable
set search_path to 'pg_catalog'
as $$
declare
  v_details jsonb;
  v_allowed_keys constant text[] := array[
    'capital_amount_minor', 'revenue_band', 'site_count',
    'intervention_regions', 'certifications', 'insurance_civil_liability'
  ];
  v_revenue_bands constant text[] := array['UNDER_500K', 'FROM_500K_TO_2M', 'FROM_2M_TO_10M', 'FROM_10M_TO_50M', 'OVER_50M', 'NOT_DISCLOSED'];
  v_regions constant text[] := array[
    'TANGER_TETOUAN_AL_HOCEIMA', 'ORIENTAL', 'FES_MEKNES', 'RABAT_SALE_KENITRA', 'BENI_MELLAL_KHENIFRA',
    'CASABLANCA_SETTAT', 'MARRAKECH_SAFI', 'DRAA_TAFILALET', 'SOUSS_MASSA', 'GUELMIM_OUED_NOUN',
    'LAAYOUNE_SAKIA_EL_HAMRA', 'DAKHLA_OUED_ED_DAHAB'
  ];
  v_certifications constant text[] := array['ISO_9001', 'ISO_14001', 'ISO_27001', 'ISO_45001', 'HACCP', 'OTHER'];
  v_number numeric;
begin
  if p_profile ? 'library_codes' then
    if jsonb_typeof(p_profile -> 'library_codes') <> 'array'
       or jsonb_array_length(p_profile -> 'library_codes') > 10
       or exists (
         select 1 from jsonb_array_elements(p_profile -> 'library_codes') code
         where jsonb_typeof(code) <> 'string' or (code #>> '{}') !~ '^[A-Z]{2,12}$'
       ) then
      raise exception 'CLIENT_PROFILE_INVALID_DETAILS' using errcode = '22023';
    end if;
  end if;

  if not (p_profile ? 'company_details') then
    return;
  end if;
  v_details := p_profile -> 'company_details';
  if jsonb_typeof(v_details) <> 'object'
     or exists (select 1 from jsonb_object_keys(v_details) key where key <> all (v_allowed_keys)) then
    raise exception 'CLIENT_PROFILE_INVALID_DETAILS' using errcode = '22023';
  end if;

  if v_details ? 'capital_amount_minor' then
    if jsonb_typeof(v_details -> 'capital_amount_minor') <> 'number' then
      raise exception 'CLIENT_PROFILE_INVALID_DETAILS' using errcode = '22023';
    end if;
    v_number := (v_details ->> 'capital_amount_minor')::numeric;
    if v_number < 0 or v_number > 1000000000000000 or trunc(v_number) <> v_number then
      raise exception 'CLIENT_PROFILE_INVALID_DETAILS' using errcode = '22023';
    end if;
  end if;

  if v_details ? 'site_count' then
    if jsonb_typeof(v_details -> 'site_count') <> 'number' then
      raise exception 'CLIENT_PROFILE_INVALID_DETAILS' using errcode = '22023';
    end if;
    v_number := (v_details ->> 'site_count')::numeric;
    if v_number < 1 or v_number > 100000 or trunc(v_number) <> v_number then
      raise exception 'CLIENT_PROFILE_INVALID_DETAILS' using errcode = '22023';
    end if;
  end if;

  if v_details ? 'revenue_band'
     and (jsonb_typeof(v_details -> 'revenue_band') <> 'string' or (v_details ->> 'revenue_band') <> all (v_revenue_bands)) then
    raise exception 'CLIENT_PROFILE_INVALID_DETAILS' using errcode = '22023';
  end if;

  if v_details ? 'insurance_civil_liability' and jsonb_typeof(v_details -> 'insurance_civil_liability') <> 'boolean' then
    raise exception 'CLIENT_PROFILE_INVALID_DETAILS' using errcode = '22023';
  end if;

  if v_details ? 'intervention_regions' then
    if jsonb_typeof(v_details -> 'intervention_regions') <> 'array'
       or jsonb_array_length(v_details -> 'intervention_regions') > 12
       or exists (
         select 1 from jsonb_array_elements(v_details -> 'intervention_regions') item
         where jsonb_typeof(item) <> 'string' or (item #>> '{}') <> all (v_regions)
       ) then
      raise exception 'CLIENT_PROFILE_INVALID_DETAILS' using errcode = '22023';
    end if;
  end if;

  if v_details ? 'certifications' then
    if jsonb_typeof(v_details -> 'certifications') <> 'array'
       or jsonb_array_length(v_details -> 'certifications') > 6
       or exists (
         select 1 from jsonb_array_elements(v_details -> 'certifications') item
         where jsonb_typeof(item) <> 'string' or (item #>> '{}') <> all (v_certifications)
       ) then
      raise exception 'CLIENT_PROFILE_INVALID_DETAILS' using errcode = '22023';
    end if;
  end if;
end;
$$;

revoke all on function private.validate_client_profile_details_v1(jsonb) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION private.validate_client_profile_payload(p_profile jsonb)
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'private'
AS $function$
declare
  v_required text[] := array[
    'legal_form', 'incorporation_date', 'activity', 'sector', 'employee_count',
    'registered_city', 'registered_address', 'contact', 'representative',
    'declarations', 'if_number', 'rc_number'
  ];
  v_incorporation_date date;
  v_employee_count numeric;
begin
  if p_profile is null
     or jsonb_typeof(p_profile) <> 'object'
     or not (p_profile ?& v_required) then
    raise exception 'CLIENT_PROFILE_REQUIRED_FIELDS_MISSING' using errcode = '22023';
  end if;

  if length(btrim(coalesce(p_profile ->> 'legal_form', ''))) not between 2 and 120
     or length(btrim(coalesce(p_profile ->> 'activity', ''))) not between 2 and 500
     or length(btrim(coalesce(p_profile ->> 'sector', ''))) not between 2 and 120
     or length(btrim(coalesce(p_profile ->> 'registered_city', ''))) not between 2 and 120 then
    raise exception 'CLIENT_PROFILE_INVALID_TEXT' using errcode = '22023';
  end if;

  if (p_profile ->> 'incorporation_date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'CLIENT_PROFILE_INVALID_DATE' using errcode = '22023';
  end if;
  v_incorporation_date := (p_profile ->> 'incorporation_date')::date;
  if v_incorporation_date < date '1800-01-01' or v_incorporation_date > current_date then
    raise exception 'CLIENT_PROFILE_INVALID_DATE' using errcode = '22023';
  end if;

  if jsonb_typeof(p_profile -> 'employee_count') <> 'number' then
    raise exception 'CLIENT_PROFILE_INVALID_EMPLOYEE_COUNT' using errcode = '22023';
  end if;
  v_employee_count := (p_profile ->> 'employee_count')::numeric;
  if v_employee_count < 0 or v_employee_count > 100000000
     or trunc(v_employee_count) <> v_employee_count then
    raise exception 'CLIENT_PROFILE_INVALID_EMPLOYEE_COUNT' using errcode = '22023';
  end if;

  if jsonb_typeof(p_profile -> 'registered_address') <> 'object'
     or length(btrim(coalesce(p_profile #>> '{registered_address,line1}', ''))) not between 3 and 300
     or jsonb_typeof(p_profile -> 'contact') <> 'object'
     or length(btrim(coalesce(p_profile #>> '{contact,phone}', ''))) not between 6 and 40
     or coalesce(p_profile #>> '{contact,email}', '') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception 'CLIENT_PROFILE_INVALID_CONTACT' using errcode = '22023';
  end if;

  if jsonb_typeof(p_profile -> 'representative') <> 'object'
     or length(btrim(coalesce(p_profile #>> '{representative,first_name}', ''))) not between 2 and 120
     or length(btrim(coalesce(p_profile #>> '{representative,last_name}', ''))) not between 2 and 120
     or length(btrim(coalesce(p_profile #>> '{representative,title}', ''))) not between 2 and 160
     or length(btrim(coalesce(p_profile #>> '{representative,phone}', ''))) not between 6 and 40
     or coalesce(p_profile #>> '{representative,email}', '') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     or length(btrim(coalesce(p_profile #>> '{representative,power}', ''))) not between 2 and 500 then
    raise exception 'CLIENT_PROFILE_INVALID_REPRESENTATIVE' using errcode = '22023';
  end if;

  if jsonb_typeof(p_profile -> 'declarations') <> 'object'
     or coalesce((p_profile #>> '{declarations,accuracy_confirmed}')::boolean, false) is not true
     or coalesce((p_profile #>> '{declarations,representation_authorized}')::boolean, false) is not true then
    raise exception 'CLIENT_PROFILE_DECLARATIONS_REQUIRED' using errcode = '22023';
  end if;

  perform private.validate_client_profile_details_v1(p_profile);
end;
$function$;
