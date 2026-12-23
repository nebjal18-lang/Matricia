begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select has_function('public','get_contract_signature_setup_v1',array['uuid']);
select has_function('public','add_contract_signature_signer_v1',array['uuid','text','uuid','text']);
select ok(not has_function_privilege('anon','public.get_contract_signature_setup_v1(uuid)','execute'),'anonymous cannot read a signature setup');
select ok(not has_function_privilege('anon','public.add_contract_signature_signer_v1(uuid,text,uuid,text)','execute'),'anonymous cannot add a signer');

set local search_path = public, extensions;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-0000000004f7","role":"authenticated","aal":"aal2"}';
select throws_ok($$select public.get_contract_signature_setup_v1('00000000-0000-4000-8000-000000000447')$$,'42501','SIGNATURE_SETUP_DENIED','a stranger cannot read the setup of a contract');
select throws_ok($$select public.add_contract_signature_signer_v1('00000000-0000-4000-8000-000000000447','CLIENT','00000000-0000-4000-8000-0000000004f7','signer:test:0447:client')$$,'42501','SIGNATURE_SIGNER_ADD_DENIED','a stranger cannot add a signer');

select * from finish();
rollback;
