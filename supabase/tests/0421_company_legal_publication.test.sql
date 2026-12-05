begin;
set local search_path=public,private,extensions;
select plan(9);

-- The COMPANY payload accepts the legal publication fields and still rejects unknown keys.
select lives_ok($$select private.admin_configuration_validate_payload_v1('COMPANY','{"legalName":"Éditeur recette","displayName":"Recette","currency":"MAD","supportEmail":"contact@example.invalid","legalForm":"SARL","publicationDirector":"Direction recette","hostName":"Hébergeur recette","hostAddress":"1 rue de recette","privacyEmail":"donnees@example.invalid","retentionFr":"3 ans","retentionAr":"3 سنوات","termsApprovalReference":"REF-421"}'::jsonb,'{}'::text[])$$,'COMPANY accepts the legal publication fields');
select throws_ok($$select private.admin_configuration_validate_payload_v1('COMPANY','{"legalName":"Éditeur recette","displayName":"Recette","currency":"MAD","supportEmail":"contact@example.invalid","unexpected":"x"}'::jsonb,'{}'::text[])$$,'22023','CONFIGURATION_SETTINGS_INVALID','unknown COMPANY keys stay refused');
select throws_ok($$select private.admin_configuration_validate_payload_v1('COMPANY','{"legalName":"Éditeur recette","displayName":"Recette","currency":"MAD","supportEmail":"contact@example.invalid","privacyEmail":"pas-un-email"}'::jsonb,'{}'::text[])$$,'22023','CONFIGURATION_COMPANY_INCOMPLETE','an invalid personal-data contact is refused');

-- Only the trusted server registers consent document sets.
select ok(not has_function_privilege('authenticated','public.register_legal_consent_documents_v2(text,text,text,jsonb,text)','EXECUTE') and not has_function_privilege('anon','public.register_legal_consent_documents_v2(text,text,text,jsonb,text)','EXECUTE'),'v2 registration is reserved to the server');

select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('test.set_env',public.register_legal_consent_documents_v2('2092-01-01','2092-01-01','fr','{"terms":{"title":"Recette 421"},"privacy":{"title":"Recette 421"},"publication":{"values":{"LEGAL_ENTITY_NAME":null}}}','ENV')::text,true);
select set_config('test.set_company',public.register_legal_consent_documents_v2('2092-01-01','2092-01-01','fr','{"terms":{"title":"Recette 421"},"privacy":{"title":"Recette 421"},"publication":{"values":{"LEGAL_ENTITY_NAME":"Éditeur recette"}}}','fb421000-0000-4000-8000-000000000001')::text,true);
select isnt(current_setting('test.set_env')::jsonb->>'id',current_setting('test.set_company')::jsonb->>'id','an approved identity yields a new set under the same text versions');
select is((select id::text from public.legal_consent_document_sets where locale='fr' order by terms_version desc,privacy_version desc,created_at desc limit 1),current_setting('test.set_company')::jsonb->>'id','the identity-bound set becomes the current set');
select throws_ok($$select public.register_legal_consent_documents_v2('2092-01-01','2092-01-01','fr','{"terms":{"title":"Modification silencieuse"},"privacy":{}}','fb421000-0000-4000-8000-000000000001')$$,'22000','LEGAL_TEXT_VERSION_COLLISION','text still cannot change silently for one identity');
select throws_ok($$select public.register_legal_consent_documents_v2('2092-01-01','2092-01-01','fr','{"terms":{},"privacy":{}}','pas-une-reference')$$,'22023','INVALID_LEGAL_DOCUMENT_SET','the identity reference is validated');
select is(public.register_legal_consent_documents_v1('2092-02-01','2092-02-01','fr','{"terms":{"title":"Recette 421 v1"},"privacy":{"title":"Recette 421 v1"}}')?'publication_ref',false,'v1 keeps its response contract');

select * from finish();
rollback;
