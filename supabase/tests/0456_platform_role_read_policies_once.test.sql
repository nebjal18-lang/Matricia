begin;
set local search_path=public,extensions;
update private.admin_execution_environment_v1 set environment='DEVELOPMENT',configuration_reference='transactional-fixture-0456',configured_at=clock_timestamp() where singleton;
select plan(3);

-- A read rule that calls the role check with constant arguments must wrap it in a scalar sub-query:
-- bare, it runs once per row (about 1 ms each). This also catches a new rule written the old way.
select is((select count(*)::int from pg_policies where schemaname='public' and cmd='SELECT'
    and regexp_count(qual,'private\.has_platform_role\(ARRAY') > regexp_count(qual,'SELECT private\.has_platform_role\(ARRAY')),
  0,'no read rule runs a constant role check once per row');
select ok((select count(*) from pg_policies where schemaname='public' and cmd='SELECT' and qual ~ 'SELECT private\.has_platform_role') > 150,
  'the role checks are still part of the read rules');
select is((select count(*)::int from pg_policies where schemaname='public' and cmd='SELECT'
    and regexp_count(qual,'SELECT private\.has_platform_role\(') > regexp_count(qual,'SELECT private\.has_platform_role\(ARRAY')),
  0,'no row-dependent role check was moved into a sub-query');

select * from finish();
rollback;
