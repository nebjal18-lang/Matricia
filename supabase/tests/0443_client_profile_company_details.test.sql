begin;
set local search_path=public,extensions;
select plan(15);

create temporary table base(p jsonb);
insert into base values ('{"legal_form":"SARL","incorporation_date":"2020-01-01","activity":"Maintenance","sector":"Services","employee_count":3,"registered_city":"Rabat","registered_address":{"line1":"1 rue Test","country_code":"MA"},"contact":{"phone":"0600000000","email":"a@b.co"},"representative":{"first_name":"Ab","last_name":"Cd","title":"Gérant","phone":"0600000000","email":"a@b.co","power":"Procuration signée"},"declarations":{"accuracy_confirmed":true,"representation_authorized":true},"if_number":"123","rc_number":"123"}');

select lives_ok($$select private.validate_client_profile_payload((select p from base))$$, 'a profile without the new optional fields stays valid');
select lives_ok($$select private.validate_client_profile_payload((select p from base) || '{"library_codes":["ACC","IT"],"company_details":{"capital_amount_minor":10000000,"revenue_band":"FROM_2M_TO_10M","site_count":3,"intervention_regions":["ORIENTAL","FES_MEKNES"],"certifications":["ISO_9001","OTHER"],"insurance_civil_liability":true}}'::jsonb)$$, 'a complete valid set of details is accepted');
select lives_ok($$select private.validate_client_profile_payload((select p from base) || '{"company_details":{}}'::jsonb)$$, 'an empty details object is accepted');

select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"company_details":{"unknown_key":1}}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'an unknown details key is refused');
select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"company_details":[]}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'details must be an object');
select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"company_details":{"capital_amount_minor":-1}}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'a negative capital is refused');
select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"company_details":{"capital_amount_minor":10.5}}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'a fractional capital in minor units is refused');
select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"company_details":{"capital_amount_minor":"100"}}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'a capital sent as text is refused');
select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"company_details":{"site_count":0}}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'zero sites is refused');
select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"company_details":{"revenue_band":"HUGE"}}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'an unknown revenue band is refused');
select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"company_details":{"intervention_regions":["MARS"]}}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'an unknown region is refused');
select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"company_details":{"certifications":["ISO_9001",5]}}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'a non-text certification is refused');
select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"company_details":{"insurance_civil_liability":"yes"}}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'insurance must be a boolean');
select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"library_codes":["acc"]}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'a library code must be upper case letters');
select throws_ok($$select private.validate_client_profile_payload((select p from base) || '{"library_codes":["AA","BB","CC","DD","EE","FF","GG","HH","II","JJ","KK"]}'::jsonb)$$, '22023', 'CLIENT_PROFILE_INVALID_DETAILS', 'more than ten libraries are refused');

select * from finish();
rollback;
