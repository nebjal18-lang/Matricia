begin;
select plan(6);

-- The shortcut must list exactly the roles the per-row functions already accept.
select ok(
  (select prosrc from pg_proc where oid = 'private.contract_party_access(uuid,uuid)'::regprocedure) like '%has_platform_role(array[''SUPER_ADMIN'',''MATRICIA_ADMIN'',''READ_ONLY_AUDITOR''],p_actor)%',
  'contract party access accepts these three platform roles');
select ok(
  (select prosrc from pg_proc where oid = 'private.mission_party_access(uuid,uuid)'::regprocedure) like '%has_platform_role(array[''SUPER_ADMIN'',''MATRICIA_ADMIN'',''READ_ONLY_AUDITOR''],p_actor)%',
  'mission party access accepts these three platform roles');
select matches(
  (select qual from pg_policies where schemaname = 'public' and policyname = 'contract_versions_party_read'),
  'SELECT private\.has_platform_role\(ARRAY\[''SUPER_ADMIN''::text, ''MATRICIA_ADMIN''::text, ''READ_ONLY_AUDITOR''::text\], (auth\.)?uid\(\)\).*OR private\.contract_party_access\(contract_id\)',
  'contract versions: same roles, checked once, then the parties');
select matches(
  (select qual from pg_policies where schemaname = 'public' and policyname = 'missions_party_read'),
  'SELECT private\.has_platform_role\(ARRAY\[''SUPER_ADMIN''::text, ''MATRICIA_ADMIN''::text, ''READ_ONLY_AUDITOR''::text\], (auth\.)?uid\(\)\).*OR private\.mission_party_access\(id\)',
  'missions: same roles, checked once, then the parties');

-- A signed-in person without any role or company still reads nothing.
select set_config('request.jwt.claims', '{"sub":"99999999-0472-4472-8472-999999999999","role":"authenticated","aal":"aal2"}', true);
select set_config('request.jwt.claim.sub', '99999999-0472-4472-8472-999999999999', true);
set local role authenticated;
select set_config('test.contract_versions', (select count(*) from public.contract_versions)::text, true), set_config('test.missions', (select count(*) from public.missions)::text, true);
reset role;
select is(current_setting('test.contract_versions'), '0', 'a stranger reads no contract version');
select is(current_setting('test.missions'), '0', 'a stranger reads no mission');

select * from finish();
rollback;
