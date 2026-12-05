-- Legal publisher identity becomes part of the governed COMPANY configuration
-- (four-eyes activation, audit, outbox) instead of deployment-only variables.
-- Consent document sets are now keyed by the published identity they showed,
-- so an approved identity change yields a new immutable set instead of a
-- LEGAL_TEXT_VERSION_COLLISION under the same terms/privacy versions.
begin;

create or replace function private.admin_configuration_validate_payload_v1(p_section text,p_settings jsonb,p_secret_keys text[]) returns void
language plpgsql immutable set search_path=pg_catalog as $$
declare settings_allowed text[];secrets_required text[];k text;v jsonb;begin
 case p_section
 when 'COMPANY' then settings_allowed:=array['legalName','displayName','ice','rc','ifNumber','address','city','country','currency','supportEmail','supportPhone','websiteUrl','defaultLocale','timezone',
  'legalForm','publicationDirector','hostName','hostAddress','privacyEmail','retentionFr','retentionAr','termsApprovalReference'];secrets_required:='{}';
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
 if p_section='PAYPAL' and coalesce(p_settings->>'PAYPAL_ENV','') not in('sandbox','live') then raise exception 'CONFIGURATION_PROVIDER_ENVIRONMENT_INVALID' using errcode='22023';end if;
 if p_section='YOUSIGN' and coalesce(p_settings->>'YOUSIGN_ENVIRONMENT','') not in('sandbox','live') then raise exception 'CONFIGURATION_PROVIDER_ENVIRONMENT_INVALID' using errcode='22023';end if;
end$$;
revoke all on function private.admin_configuration_validate_payload_v1(text,jsonb,text[]) from public,anon,authenticated,service_role;

-- 'ENV' identifies sets built from deployment variables (existing rows), 'SAMPLE'
-- the built-in fictitious example shown until an identity is approved;
-- an approved COMPANY revision is referenced by its id.
alter table public.legal_consent_document_sets add column publication_ref text not null default 'ENV'
 check(publication_ref in('ENV','SAMPLE') or publication_ref~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');
alter table public.legal_consent_document_sets drop constraint legal_consent_document_sets_terms_version_privacy_version_l_key;
alter table public.legal_consent_document_sets add constraint legal_consent_document_sets_versions_publication_key unique(terms_version,privacy_version,locale,publication_ref);

create function public.register_legal_consent_documents_v2(p_terms_version text,p_privacy_version text,p_locale text,p_snapshot jsonb,p_publication_ref text)returns jsonb language plpgsql security definer set search_path=pg_catalog,private,extensions as $$
declare current_set public.legal_consent_document_sets%rowtype;existing public.legal_consent_document_sets%rowtype;h text;
begin
 if coalesce(auth.role(),'')<>'service_role'then raise exception'LEGAL_DOCUMENT_REGISTRATION_DENIED'using errcode='42501';end if;
 if p_locale is null or p_locale not in('fr','ar')or coalesce(p_terms_version,'')!~'^\d{4}-\d{2}-\d{2}$'or coalesce(p_privacy_version,'')!~'^\d{4}-\d{2}-\d{2}$'or jsonb_typeof(p_snapshot)is distinct from'object'or jsonb_typeof(p_snapshot->'terms')is distinct from'object'or jsonb_typeof(p_snapshot->'privacy')is distinct from'object'or octet_length(p_snapshot::text)>262144
  or p_publication_ref is null or not(p_publication_ref in('ENV','SAMPLE') or p_publication_ref~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')then raise exception'INVALID_LEGAL_DOCUMENT_SET'using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('legal-document-set:'||p_locale,0));
 select*into current_set from public.legal_consent_document_sets where locale=p_locale order by terms_version desc,privacy_version desc,created_at desc limit 1;
 if found and(p_terms_version<current_set.terms_version or p_privacy_version<current_set.privacy_version)then raise exception'LEGAL_DOCUMENT_VERSION_OUTDATED'using errcode='55000';end if;
 h:=encode(extensions.digest(convert_to(p_snapshot::text,'UTF8'),'sha256'),'hex');
 select*into existing from public.legal_consent_document_sets where terms_version=p_terms_version and privacy_version=p_privacy_version and locale=p_locale and publication_ref=p_publication_ref;
 if found then if existing.source_hash<>h then raise exception'LEGAL_TEXT_VERSION_COLLISION'using errcode='22000';end if;
 else insert into public.legal_consent_document_sets(terms_version,privacy_version,locale,snapshot,source_hash,publication_ref)values(p_terms_version,p_privacy_version,p_locale,p_snapshot,h,p_publication_ref)returning*into existing;end if;
 return jsonb_build_object('id',existing.id,'terms_version',existing.terms_version,'privacy_version',existing.privacy_version,'locale',existing.locale,'source_hash',existing.source_hash,'publication_ref',existing.publication_ref);
end$$;
revoke all on function public.register_legal_consent_documents_v2(text,text,text,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.register_legal_consent_documents_v2(text,text,text,jsonb,text) to service_role;
-- v1 keeps its contract: it registers sets built from deployment variables.
create or replace function public.register_legal_consent_documents_v1(p_terms_version text,p_privacy_version text,p_locale text,p_snapshot jsonb)returns jsonb language sql security definer set search_path=pg_catalog,public as $$
 select public.register_legal_consent_documents_v2(p_terms_version,p_privacy_version,p_locale,p_snapshot,'ENV')-'publication_ref';
$$;
revoke all on function public.register_legal_consent_documents_v1(text,text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.register_legal_consent_documents_v1(text,text,text,jsonb) to service_role;

commit;
