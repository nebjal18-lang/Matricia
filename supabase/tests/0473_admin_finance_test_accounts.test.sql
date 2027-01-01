begin;
select plan(6);

select has_function('public', 'list_admin_finance_dashboard', array['integer', 'boolean'], 'the finance list takes the test account choice');
select hasnt_function('public', 'list_admin_finance_dashboard', array['integer'], 'only one version of the list exists');
select ok(not has_function_privilege('anon', 'public.list_admin_finance_dashboard(integer,boolean)', 'EXECUTE'), 'a visitor cannot read the finance list');
select ok(has_function_privilege('authenticated', 'public.list_admin_finance_dashboard(integer,boolean)', 'EXECUTE'), 'a signed-in person can call it; the function checks the role');
select throws_ok($$select public.list_admin_finance_dashboard(10, false)$$, '42501', 'ADMIN_FINANCE_DASHBOARD_DENIED', 'without a finance role the list is refused');
select is(
  (select count(*)::integer from regexp_matches(pg_get_functiondef('public.list_admin_finance_dashboard(integer,boolean)'::regprocedure), 'p_include_test_accounts or not o\.is_test_account', 'g')),
  6, 'each of the six lists leaves test accounts out before its row limit');

select * from finish();
rollback;
