begin;
set local search_path=public,private,extensions;
select plan(5);
grant usage on schema extensions to authenticated;

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
select ('fc446000-0000-4000-8000-00000000000'||n)::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','planning-'||n||'-446@example.invalid','',now(),'{}','{}',now(),now(),'','','','' from generate_series(1,2) n;
insert into public.organizations(id,legal_name,display_name,status,created_by)
select ('fc446100-0000-4000-8000-00000000000'||n)::uuid,'PL446 '||n,'PL446 '||n,'ACTIVE','fc446000-0000-4000-8000-000000000001' from generate_series(1,2) n;
insert into public.organization_memberships(id,organization_id,user_id,status)
select ('fc446200-0000-4000-8000-00000000000'||n)::uuid,('fc446100-0000-4000-8000-00000000000'||n)::uuid,('fc446000-0000-4000-8000-00000000000'||n)::uuid,'ACTIVE' from generate_series(1,2) n;
insert into public.organization_member_roles(membership_id,role_code)
select ('fc446200-0000-4000-8000-00000000000'||n)::uuid,'PROVIDER_OWNER' from generate_series(1,2) n;

-- One request per case; replica mode skips the matching and quote workflows, irrelevant to the calendar.
create function pg_temp.k(prefix text,n integer) returns uuid language sql immutable as $$ select (prefix||'-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create temp table cases(n integer,request_status text,quote_status text);
insert into cases values(1,'INVITED',null),(2,'VIEWED',null),(3,'ACCEPTED',null),(4,'ACCEPTED','DRAFT'),(5,'ACCEPTED','REVISION_REQUESTED'),
 (6,'ACCEPTED','SUBMITTED'),(7,'ACCEPTED','SELECTED'),(8,'ACCEPTED','NOT_SELECTED'),(9,'ACCEPTED','WITHDRAWN'),(10,'DECLINED',null);
set local session_replication_role=replica;
insert into public.service_request_versions(id,request_id,client_organization_id,library_id,version_number,description,urgency,required_quote_data,catalog_snapshot_hash,questionnaire_snapshot_hash,change_reason,content_hash,created_by)
select pg_temp.k('fc446300',n),pg_temp.k('fc446400',n),pg_temp.k('fc446500',1),pg_temp.k('fc446500',2),1,'Demande de test '||n,'NORMAL','{}',repeat('a',64),repeat('a',64),'Test',repeat('a',64),'fc446000-0000-4000-8000-000000000001' from cases;
insert into public.rfqs(id,request_id,request_version_id,matching_run_id,deadline,invited_count,opened_by)
select pg_temp.k('fc446600',n),pg_temp.k('fc446400',n),pg_temp.k('fc446300',n),pg_temp.k('fc446500',3),current_date+interval'5 days',1,'fc446000-0000-4000-8000-000000000001' from cases;
insert into public.rfq_providers(id,rfq_id,provider_organization_id,matching_candidate_id,status,responded_at,decline_reason)
select pg_temp.k('fc446700',n),pg_temp.k('fc446600',n),'fc446100-0000-4000-8000-000000000001',pg_temp.k('fc446800',n),request_status,
 case when request_status in('ACCEPTED','DECLINED')then now()end,case when request_status='DECLINED'then'Indisponible'end from cases;
insert into public.quotes(id,rfq_id,rfq_provider_id,provider_organization_id,status,selected_version_id,created_by)
select pg_temp.k('fc446900',n),pg_temp.k('fc446600',n),pg_temp.k('fc446700',n),'fc446100-0000-4000-8000-000000000001',quote_status,
 case when quote_status='SELECTED'then pg_temp.k('fc446a00',n)end,'fc446000-0000-4000-8000-000000000001' from cases where quote_status is not null;
set local session_replication_role=origin;

create function pg_temp.act_as(p_user text) returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user,true),set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal','aal2')::text,true) $$;
create function pg_temp.requests(p_org text) returns text language sql as $$
 select coalesce(string_agg(right(e->>'source_id',2)::integer::text,',' order by e->>'source_id'),'') from jsonb_array_elements(
  public.get_my_provider_planning_v1(p_org::uuid,current_date::timestamptz,(current_date+31)::timestamptz,current_date,current_date+31)->'events')e where e->>'kind'='consultation' $$;

select pg_temp.act_as('fc446000-0000-4000-8000-000000000001');
set local role authenticated;
select is(pg_temp.requests('fc446100-0000-4000-8000-000000000001'),'1,2,3,4,5','seules les demandes à traiter ou à chiffrer restent au planning');
select pg_temp.act_as('fc446000-0000-4000-8000-000000000002');
select is(pg_temp.requests('fc446100-0000-4000-8000-000000000002'),'','un autre sous-traitant ne voit aucune de ces demandes');
select throws_ok($$select pg_temp.requests('fc446100-0000-4000-8000-000000000001')$$,'42501','PROVIDER_PLANNING_SCOPE_DENIED','le planning d’une autre organisation reste refusé');
reset role;
select ok(has_function_privilege('authenticated','public.get_my_provider_planning_v1(uuid,timestamptz,timestamptz,date,date,integer,integer)','execute'),'les membres connectés gardent l’accès');
select ok(not has_function_privilege('anon','public.get_my_provider_planning_v1(uuid,timestamptz,timestamptz,date,date,integer,integer)','execute'),'un visiteur anonyme n’a pas accès');
select * from finish();
rollback;
