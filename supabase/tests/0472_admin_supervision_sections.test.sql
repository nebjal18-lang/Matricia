-- The administration reads only the sections a page shows, in pages, with the real links between dossiers.
begin;
select plan(17);
set local statement_timeout = '30s';
set local search_path = pg_catalog, public, extensions;

create temp table fx on commit drop as
select extensions.gen_random_uuid() as admin, extensions.gen_random_uuid() as client_user, extensions.gen_random_uuid() as session_admin, extensions.gen_random_uuid() as session_client,
       extensions.gen_random_uuid() as org_c, extensions.gen_random_uuid() as org_p, extensions.gen_random_uuid() as request, extensions.gen_random_uuid() as matching,
       extensions.gen_random_uuid() as rfq, extensions.gen_random_uuid() as quote, extensions.gen_random_uuid() as other_quote, extensions.gen_random_uuid() as quote_version,
       extensions.gen_random_uuid() as contract, extensions.gen_random_uuid() as contract_version, extensions.gen_random_uuid() as mission;

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select x.id,'00000000-0000-0000-0000-000000000000'::uuid,'authenticated','authenticated','sections0472-'||x.id||'@example.invalid','',now(),'{}','{}',now(),now()
from fx, lateral (values (fx.admin),(fx.client_user)) x(id);
insert into auth.sessions(id,user_id,created_at,updated_at,aal) select session_admin,admin,now(),now(),'aal2'::auth.aal_level from fx union all select session_client,client_user,now(),now(),'aal2'::auth.aal_level from fx;
insert into public.platform_user_roles(user_id,role_code) select admin,'MATRICIA_ADMIN' from fx;
insert into public.organizations(id,legal_name,display_name,status,created_by)
select org_c,'Sections Client 0472','Sections Client 0472','ACTIVE',admin from fx union all select org_p,'Sections Provider 0472','Sections Provider 0472','ACTIVE',admin from fx;

-- Only the links matter here: the business rules that build each dossier have their own tests.
create function pg_temp.put(p_table text, p_values jsonb) returns void language plpgsql as $$
declare filled jsonb;
begin
  select coalesce(jsonb_object_agg(c.column_name, case
      when c.data_type = 'uuid' then to_jsonb(extensions.gen_random_uuid())
      when c.data_type in ('integer','bigint','numeric','smallint') then to_jsonb(1)
      when c.data_type = 'jsonb' then '{}'::jsonb
      when c.data_type = 'date' then to_jsonb(current_date)
      when c.data_type like 'timestamp%' then to_jsonb(now() + interval '30 days')
      when c.data_type = 'boolean' then to_jsonb(false)
      when c.data_type = 'ARRAY' then '[]'::jsonb
      when c.data_type = 'character' then to_jsonb('MAD'::text)
      when c.column_name like '%hash%' or c.column_name like '%sha256%' then to_jsonb(repeat('a',64))
      else to_jsonb('Essai 0472 ligne'::text) end), '{}'::jsonb) || p_values
    into filled
    from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = p_table and c.is_nullable = 'NO' and c.column_default is null and c.is_generated = 'NEVER' and c.is_identity = 'NO';
  execute format('insert into public.%1$I(%2$s) select %2$s from jsonb_populate_record(null::public.%1$I,$1)', p_table, (select string_agg(quote_ident(k), ',') from jsonb_object_keys(filled) k)) using filled;
end $$;
set local session_replication_role = replica;
select pg_temp.put('service_requests', jsonb_build_object('id',request,'client_organization_id',org_c,'created_by',admin)) from fx;
select pg_temp.put('matching_runs', jsonb_build_object('id',matching,'request_id',request,'target_panel_size',3)) from fx;
select pg_temp.put('rfqs', jsonb_build_object('id',rfq,'request_id',request,'matching_run_id',matching,'invited_count',3)) from fx;
select pg_temp.put('quotes', jsonb_build_object('id',quote,'rfq_id',rfq,'provider_organization_id',org_p,'status','SELECTED','selected_version_id',quote_version,'current_version_id',quote_version,'last_published_version_id',quote_version)) from fx;
select pg_temp.put('quotes', jsonb_build_object('id',other_quote,'rfq_id',rfq,'provider_organization_id',org_c,'status','NOT_SELECTED')) from fx;
select pg_temp.put('quote_versions', jsonb_build_object('id',quote_version,'quote_id',quote,'rfq_id',rfq,'provider_organization_id',org_p,'lifecycle_status','SUBMITTED','submitted_at',now(),'deliverables','["Livrable 0472"]'::jsonb,'subtotal_minor',1000,'tax_minor',0,'total_minor',1000,'recurring_subtotal_minor',0)) from fx;
select pg_temp.put('contracts', jsonb_build_object('id',contract,'client_organization_id',org_c,'provider_organization_id',org_p)) from fx;
select pg_temp.put('contract_versions', jsonb_build_object('id',contract_version,'contract_id',contract,'selected_quote_version_id',quote_version,'request_snapshot',jsonb_build_object('service_version_id',extensions.gen_random_uuid()))) from fx;
select pg_temp.put('missions', jsonb_build_object('id',mission,'contract_id',contract,'contract_version_id',contract_version,'client_organization_id',org_c,'provider_organization_id',org_p)) from fx;
set local session_replication_role = origin;

create function pg_temp.ask(p_user uuid, p_session uuid, p_sections text[], p_limit integer default 100, p_offset integer default 0, p_linked text default null) returns jsonb language plpgsql as $$
declare answer jsonb;
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub',p_user,'role','authenticated','aal','aal2','session_id',p_session)::text, true), set_config('request.jwt.claim.sub', p_user::text, true);
  set local role authenticated;
  begin
    answer := public.list_admin_supervision_sections_v1(p_sections, p_limit, p_offset, p_linked);
  exception when others then answer := jsonb_build_object('refused', sqlstate);
  end;
  reset role;
  return answer;
end $$;
-- Reads every page of one section, as the site does, and returns its row for one dossier.
create function pg_temp.row_of(p_section text, p_id uuid, p_linked text) returns jsonb language plpgsql as $$
declare answer jsonb; item jsonb; ofs integer := 0;
begin
  loop
    select pg_temp.ask(fx.admin, fx.session_admin, array[p_section], 100, ofs, p_linked) into answer from fx;
    select value into item from jsonb_array_elements(answer->p_section) where value->>'id' = p_id::text;
    exit when item is not null or jsonb_array_length(answer->p_section) = 0 or ofs > 20000;
    ofs := ofs + 100;
  end loop;
  return item;
end $$;

select is(has_function_privilege('anon','public.list_admin_supervision_sections_v1(text[],integer,integer,text)','EXECUTE'), false, 'a visitor cannot call the supervision');
select is(has_function_privilege('authenticated','private.dossier_chain_v1(uuid,uuid,uuid,uuid,uuid)','EXECUTE'), false, 'nobody calls the link finder directly');
select is(pg_temp.ask(client_user, session_client, array['quotes'])->>'refused', '42501', 'a user without a platform role is refused') from fx;
select is(pg_temp.ask(admin, session_admin, array['quotes','salaries'])->>'refused', '22023', 'an unknown section is refused') from fx;
select is(pg_temp.ask(admin, session_admin, array['quotes'], 10, 0, 'missions')->>'refused', '22023', 'links cannot be asked for a section that is not read') from fx;

create temp table one on commit drop as select pg_temp.ask(admin, session_admin, array['quotes'], 1) as answer from fx;
select is((select jsonb_array_length(answer->'quotes') from one), 1, 'the page size is respected');
select is((select coalesce(jsonb_array_length(answer->'missions'),0) + coalesce(jsonb_array_length(answer->'requests'),0) + coalesce(jsonb_array_length(answer->'documents'),0) from one), 0, 'sections that were not asked stay empty');
select is((select (answer->>'largest_total')::bigint from one), (select count(*) from public.quotes), 'the total tells how many pages remain');
select isnt((select answer->'quotes'->0->>'id' from one), (select pg_temp.ask(admin, session_admin, array['quotes'], 1, 1)->'quotes'->0->>'id' from fx), 'the second page brings another row');
select ok(not (select answer->'quotes'->0 ? 'chain' from one), 'links are worked out only when asked');

create temp table links on commit drop as
select jsonb_build_object('request_id',request,'matching_id',matching,'quote_id',quote,'contract_id',contract,'mission_id',mission) as chain from fx;
select is(pg_temp.row_of('requests', request, 'requests')->'chain', (select chain from links), 'a request knows its whole dossier') from fx;
select is(pg_temp.row_of('quotes', quote, 'quotes')->'chain', (select chain from links), 'the retained quote knows its contract and mission') from fx;
select is(pg_temp.row_of('contracts', contract, 'contracts')->'chain', (select chain from links), 'a contract knows the quote it comes from') from fx;
select is(pg_temp.row_of('missions', mission, 'missions')->'chain', (select chain from links), 'a mission knows the request it answers') from fx;
select is(pg_temp.row_of('quotes', other_quote, 'quotes')->'chain'->>'contract_id', null, 'a quote that was not retained has no contract') from fx;
select is(pg_temp.row_of('quotes', other_quote, 'quotes')->'chain'->>'request_id', (select request::text from fx), 'and still knows its request') from fx;

select is(
  (select array_agg(k order by k) from jsonb_object_keys((select pg_temp.ask(admin, session_admin, null, 1) from fx)) k),
  (select array_agg(k order by k) from jsonb_object_keys((select pg_temp.ask(admin, session_admin, array['quotes'], 1) from fx)) k),
  'every answer has the same shape, whatever was asked');

select * from finish();
rollback;
