-- Coordonnées bancaires de Matricia (décision D-05, tâche 2.1) : le RIB sur lequel les prestataires
-- règlent leur commission entre dans la configuration COMPANY gouvernée (double validation, audit,
-- version), au lieu d'être communiqué hors système. Le contrôle serveur reprend celui de l'écran :
-- le RIB compte 24 chiffres, l'IBAN marocain passe le contrôle modulo 97 et se termine par le RIB,
-- et la banque, le titulaire et le RIB vont ensemble.
begin;

create or replace function private.iban_mod97_valid_v1(p_iban text) returns boolean
language sql immutable set search_path=pg_catalog as $$
 select p_iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$' and coalesce((
  select (string_agg(case when c ~ '[0-9]' then c else (ascii(c)-55)::text end,'' order by n))::numeric % 97 = 1
  from regexp_split_to_table(substr(p_iban,5)||substr(p_iban,1,4),'') with ordinality as t(c,n)),false)
$$;
revoke all on function private.iban_mod97_valid_v1(text) from public,anon,authenticated,service_role;

create or replace function private.admin_configuration_validate_payload_v1(p_section text,p_settings jsonb,p_secret_keys text[]) returns void
language plpgsql immutable set search_path=pg_catalog as $$
declare settings_allowed text[];secrets_required text[];k text;v jsonb;begin
 case p_section
 when 'COMPANY' then settings_allowed:=array['legalName','displayName','ice','rc','ifNumber','address','city','country','currency','supportEmail','supportPhone','websiteUrl','defaultLocale','timezone',
  'legalForm','publicationDirector','hostName','hostAddress','privacyEmail','retentionFr','retentionAr','termsApprovalReference',
  'bankName','bankAccountHolder','bankRib','bankIban'];secrets_required:='{}';
 when 'RESEND' then settings_allowed:=array['RESEND_FROM_EMAIL','RESEND_FROM_NAME','EMAIL_RECIPIENT_ALLOWLIST'];secrets_required:=array['RESEND_API_KEY','RESEND_WEBHOOK_SECRET'];
 when 'PAYPAL' then settings_allowed:=array['PAYPAL_ENV','PAYPAL_CLIENT_ID','PAYPAL_WEBHOOK_ID','PAYPAL_WEBHOOK_CERT_URL','PAYPAL_ALLOWED_CURRENCIES'];secrets_required:=array['PAYPAL_CLIENT_SECRET','PAYPAL_WEBHOOK_CERTIFICATE_PEM_BASE64'];
 when 'YOUSIGN' then settings_allowed:=array['YOUSIGN_ENVIRONMENT','YOUSIGN_WORKSPACE_ID'];secrets_required:=array['YOUSIGN_API_KEY','YOUSIGN_WEBHOOK_SECRET'];
 when 'SCANNER' then settings_allowed:=array['MALWARE_SCANNER_URL','MALWARE_SCANNER_ALLOWED_HOSTS'];secrets_required:=array['MALWARE_SCANNER_TOKEN'];
 else raise exception 'CONFIGURATION_SECTION_INVALID' using errcode='22023';end case;
 if p_settings is null or jsonb_typeof(p_settings)<>'object' or octet_length(p_settings::text)>32768 or p_secret_keys is null
  or cardinality(p_secret_keys)<>cardinality(secrets_required) or not p_secret_keys@>secrets_required or not p_secret_keys<@secrets_required then
  raise exception 'CONFIGURATION_PAYLOAD_INVALID' using errcode='22023';end if;
 for k,v in select * from jsonb_each(p_settings)loop
  if not k=any(settings_allowed) or jsonb_typeof(v)<>'string' or length(v#>>'{}')>4096 or (v#>>'{}')~'[\x00-\x08\x0B\x0C\x0E-\x1F]' then
   raise exception 'CONFIGURATION_SETTINGS_INVALID' using errcode='22023';end if;
 end loop;
 if p_section='COMPANY' and (length(btrim(coalesce(p_settings->>'legalName','')))<2 or length(btrim(coalesce(p_settings->>'displayName','')))<2 or coalesce(p_settings->>'currency','')!~'^[A-Z]{3}$' or coalesce(p_settings->>'supportEmail','')!~'^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then
  raise exception 'CONFIGURATION_COMPANY_INCOMPLETE' using errcode='22023';end if;
 if p_section='COMPANY' and coalesce(p_settings->>'privacyEmail','')<>'' and (p_settings->>'privacyEmail')!~'^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
  raise exception 'CONFIGURATION_COMPANY_INCOMPLETE' using errcode='22023';end if;
 if p_section='COMPANY' and (coalesce(p_settings->>'bankName','')<>'' or coalesce(p_settings->>'bankAccountHolder','')<>'' or coalesce(p_settings->>'bankRib','')<>'' or coalesce(p_settings->>'bankIban','')<>'') then
  if length(btrim(coalesce(p_settings->>'bankName','')))<2 or length(btrim(coalesce(p_settings->>'bankAccountHolder','')))<2 or coalesce(p_settings->>'bankRib','')!~'^[0-9]{24}$'
   or (coalesce(p_settings->>'bankIban','')<>'' and ((p_settings->>'bankIban')!~'^MA[0-9]{26}$' or not private.iban_mod97_valid_v1(p_settings->>'bankIban') or right(p_settings->>'bankIban',24)<>(p_settings->>'bankRib'))) then
   raise exception 'CONFIGURATION_COMPANY_BANK_INVALID' using errcode='22023';end if;
 end if;
 if p_section='PAYPAL' and coalesce(p_settings->>'PAYPAL_ENV','') not in('sandbox','live') then raise exception 'CONFIGURATION_PROVIDER_ENVIRONMENT_INVALID' using errcode='22023';end if;
 if p_section='YOUSIGN' and coalesce(p_settings->>'YOUSIGN_ENVIRONMENT','') not in('sandbox','live') then raise exception 'CONFIGURATION_PROVIDER_ENVIRONMENT_INVALID' using errcode='22023';end if;
end$$;
revoke all on function private.admin_configuration_validate_payload_v1(text,jsonb,text[]) from public,anon,authenticated,service_role;

commit;
