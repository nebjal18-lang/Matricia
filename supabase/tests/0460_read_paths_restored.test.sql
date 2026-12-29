begin;
set local search_path=public,extensions,pg_temp;
select no_plan();
grant usage on schema extensions to authenticated;

-- A STABLE or IMMUTABLE function called through the API runs in a read-only transaction: it must not reach,
-- even through another function, a row lock or a write. Comments and string literals are ignored.
create temp view functions460 as
 select p.oid,n.nspname,p.proname,p.provolatile,
  regexp_replace(regexp_replace(regexp_replace(p.prosrc,'--[^\n]*','','g'),'/\*.*?\*/','','g'),'''(?:[^'']|'''')*''','''''','g') as code
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and p.prokind='f';
create temp table writers460 as
 with recursive edges as (
  select a.oid as caller,b.oid as callee from functions460 a join functions460 b
   on a.oid<>b.oid and strpos(a.code,b.nspname||'.'||b.proname)>0 and a.code ~* ('\m'||b.nspname||'\.'||b.proname||'\s*\(')
 ), writers(oid) as (
  select oid from functions460
  where code ~* '\mfor\s+(share|update|no\s+key\s+update|key\s+share)\M' or code ~* '\minsert\s+into\M'
     or code ~* '\mdelete\s+from\M' or code ~* '\mupdate\s+(public|private)\.\w+(\s+(as\s+)?\w+)?\s+set\M'
  union
  select e.caller from edges e join writers w on w.oid=e.callee
 )
 select oid from writers;
select is_empty(
 $q$select f.oid::regprocedure::text from functions460 f join writers460 w on w.oid=f.oid
    where f.nspname='public' and f.provolatile<>'v'$q$,
 'no read-only public function locks or writes rows');

select is_empty(
 $q$select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and not p.prosecdef and p.prosrc ~ '\mprivate\.'
      and has_function_privilege('authenticated',p.oid,'EXECUTE')$q$,
 'no caller-rights public function names a schema the caller cannot use');

select ok(not has_function_privilege('anon','public.client_home_access_v1(uuid)','execute'),'visitors cannot ask about memberships');

create temp table who460(member uuid,stranger uuid,org uuid);
grant select on who460 to authenticated;
do $$
declare m uuid:=extensions.gen_random_uuid();s uuid:=extensions.gen_random_uuid();o uuid:=extensions.gen_random_uuid();ms uuid:=extensions.gen_random_uuid();
begin
 insert into auth.users(id,email)values(m,'t460m-'||m||'@example.invalid'),(s,'t460s-'||s||'@example.invalid');
 insert into public.organizations(id,legal_name,display_name,status,created_by)values(o,'TEST460 Client','TEST460 Client','ACTIVE',m);
 insert into public.organization_memberships(id,organization_id,user_id,status,activated_at)values(ms,o,m,'ACTIVE',clock_timestamp());
 insert into public.organization_member_roles(membership_id,role_code,granted_by)values(ms,'CLIENT_OWNER',m);
 insert into who460 values(m,s,o);
end$$;

select set_config('request.jwt.claims',jsonb_build_object('sub',member,'role','authenticated','aal','aal1')::text,true) from who460;
set local role authenticated;
select is((select public.get_client_home_snapshot_v1(org,'fr')->>'organization_name' from who460),'TEST460 Client',
 'a signed-in client member reads the dashboard summary');
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',stranger,'role','authenticated','aal','aal1')::text,true) from who460;
set local role authenticated;
select throws_ok($$select public.get_client_home_snapshot_v1((select org from who460),'fr')$$,'42501','CLIENT_HOME_DENIED',
 'someone outside the organisation is refused');
reset role;

select * from finish();
rollback;
