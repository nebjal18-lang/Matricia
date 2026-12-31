begin;
select plan(4);

select ok(not has_function_privilege('anon', 'public.franchise_message_counterparties(uuid)', 'EXECUTE'), 'a visitor cannot list recipients');
select ok(has_function_privilege('authenticated', 'public.franchise_message_counterparties(uuid)', 'EXECUTE'), 'a signed-in person can call it; the function checks the mandate');
select throws_ok($$select public.franchise_message_counterparties('00000000-0000-4000-8000-000000000474')$$, '42501', 'FRANCHISE_MESSAGE_SCOPE_DENIED', 'without an active mandate the list is refused');
select ok(pg_get_functiondef('public.franchise_message_counterparties(uuid)'::regprocedure) !~* '(legal_name|display_name)', 'no organization name leaves the function');

select * from finish();
rollback;
