begin;
set local search_path=public,private,extensions;
select plan(12);
-- Valeurs fictives : code banque 999999, jamais attribué. L'IBAN MA15999999000000000012345601 passe le modulo 97.

-- Le contrôle de l'IBAN suit ISO 13616.
select is(private.iban_mod97_valid_v1('MA15999999000000000012345601'),true,'a well-formed Moroccan IBAN passes the mod 97 check');
select is(private.iban_mod97_valid_v1('MA15999999000000000012345602'),false,'one wrong digit fails the mod 97 check');
select is(private.iban_mod97_valid_v1('pas un iban'),false,'free text is not an IBAN');
select ok(not has_function_privilege('authenticated','private.iban_mod97_valid_v1(text)','EXECUTE') and not has_function_privilege('anon','private.iban_mod97_valid_v1(text)','EXECUTE'),'the IBAN check is not callable by clients');

-- La configuration COMPANY accepte des coordonnées bancaires complètes, ou aucune.
select lives_ok($$select private.admin_configuration_validate_payload_v1('COMPANY','{"legalName":"Éditeur recette","displayName":"Recette","currency":"MAD","supportEmail":"contact@example.invalid"}'::jsonb,'{}'::text[])$$,'a company profile without bank details stays valid');
select lives_ok($$select private.admin_configuration_validate_payload_v1('COMPANY','{"legalName":"Éditeur recette","displayName":"Recette","currency":"MAD","supportEmail":"contact@example.invalid","bankName":"Banque Recette","bankAccountHolder":"Éditeur recette","bankRib":"999999000000000012345601","bankIban":"MA15999999000000000012345601"}'::jsonb,'{}'::text[])$$,'complete bank details with a coherent IBAN are accepted');
select lives_ok($$select private.admin_configuration_validate_payload_v1('COMPANY','{"legalName":"Éditeur recette","displayName":"Recette","currency":"MAD","supportEmail":"contact@example.invalid","bankName":"Banque Recette","bankAccountHolder":"Éditeur recette","bankRib":"999999000000000012345601","bankIban":""}'::jsonb,'{}'::text[])$$,'the IBAN stays optional');

-- Chaque incohérence est refusée avec le même code.
select throws_ok($$select private.admin_configuration_validate_payload_v1('COMPANY','{"legalName":"Éditeur recette","displayName":"Recette","currency":"MAD","supportEmail":"contact@example.invalid","bankName":"Banque Recette","bankAccountHolder":"Éditeur recette","bankRib":"99999900000000001234560"}'::jsonb,'{}'::text[])$$,'22023','CONFIGURATION_COMPANY_BANK_INVALID','a RIB of 23 digits is refused');
select throws_ok($$select private.admin_configuration_validate_payload_v1('COMPANY','{"legalName":"Éditeur recette","displayName":"Recette","currency":"MAD","supportEmail":"contact@example.invalid","bankName":"Banque Recette","bankAccountHolder":"Éditeur recette","bankRib":"999999000000000012345601","bankIban":"MA15999999000000000012345602"}'::jsonb,'{}'::text[])$$,'22023','CONFIGURATION_COMPANY_BANK_INVALID','an IBAN with a wrong check sum is refused');
select throws_ok($$select private.admin_configuration_validate_payload_v1('COMPANY','{"legalName":"Éditeur recette","displayName":"Recette","currency":"MAD","supportEmail":"contact@example.invalid","bankName":"Banque Recette","bankAccountHolder":"Éditeur recette","bankRib":"999999000000000012345699","bankIban":"MA15999999000000000012345601"}'::jsonb,'{}'::text[])$$,'22023','CONFIGURATION_COMPANY_BANK_INVALID','an IBAN that does not end with the RIB is refused');
select throws_ok($$select private.admin_configuration_validate_payload_v1('COMPANY','{"legalName":"Éditeur recette","displayName":"Recette","currency":"MAD","supportEmail":"contact@example.invalid","bankName":"Banque Recette","bankRib":"999999000000000012345601"}'::jsonb,'{}'::text[])$$,'22023','CONFIGURATION_COMPANY_BANK_INVALID','a RIB without account holder is refused');
-- Les clés bancaires n'existent que dans la section COMPANY.
select throws_ok($$select private.admin_configuration_validate_payload_v1('SCANNER','{"MALWARE_SCANNER_URL":"https://scanner.example.invalid","MALWARE_SCANNER_ALLOWED_HOSTS":"scanner.example.invalid","bankRib":"999999000000000012345601"}'::jsonb,array['MALWARE_SCANNER_TOKEN'])$$,'22023','CONFIGURATION_SETTINGS_INVALID','bank keys are refused outside the COMPANY section');
select * from finish();
rollback;
