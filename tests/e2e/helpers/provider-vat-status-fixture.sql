-- Consultation ouverte à un sous-traitant personne physique, avec un justificatif fiscal analysé et une identité vérifiée.
-- Local Docker seulement ; chargé par tests/e2e/provider-vat-status.spec.ts, qui remplace les jetons {{...}}.
insert into public.tax_categories(code,name_fr,name_ar,description_fr,description_ar,category_kind,status)
values('VAT_E2E_{{RUN}}','Devis E2E TVA','اختبار الضريبة','Catégorie fiscale de test','فئة اختبار','SERVICE','ACTIVE');
insert into public.tax_rule_versions(id,jurisdiction_code,category_code,version,rate_basis_points,effective_from,status,professional_validation_status,rule_type,priority,conditions,legal_reference,rounding_strategy,approved_by,approved_at,validation_reference,content_hash,change_reason)
values('{{ns}}-0001-4000-8000-000000000001','MA','VAT_E2E_{{RUN}}',1,2000,'2026-01-01','ACTIVE','VALIDATED','VAT',100,'{}','Référence fiscale de test','HALF_AWAY_FROM_ZERO_TO_MINOR_UNIT','{{provider}}',now(),'TEST-VALIDATION',repeat('5',64),'Règle valide test');

insert into public.organizations(id,legal_name,display_name,status,created_by) values
('{{ns}}-0002-4000-8000-000000000001','TEST TVA Client {{run}}','TEST TVA Client {{run}}','ACTIVE','{{provider}}'),
('{{ns}}-0002-4000-8000-000000000002','TEST TVA Prestataire {{run}}','TEST TVA Prestataire {{run}}','ACTIVE','{{provider}}');
insert into public.organization_memberships(id,organization_id,user_id,status) values('{{ns}}-0003-4000-8000-000000000001','{{ns}}-0002-4000-8000-000000000002','{{provider}}','ACTIVE');
insert into public.organization_member_roles(membership_id,role_code) values('{{ns}}-0003-4000-8000-000000000001','PROVIDER_SALES');
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by) values('{{ns}}-0004-4000-8000-000000000001','VAT_E2E_{{RUN}}','vat-e2e-{{run}}','{{ns}}-0002-4000-8000-000000000001','DRAFT','{{provider}}');
insert into public.catalog_categories(id,library_id,code,slug,status,created_by) values('{{ns}}-0004-4000-8000-000000000002','{{ns}}-0004-4000-8000-000000000001','VAT_E2E_CAT_{{RUN}}','vat-e2e-cat-{{run}}','DRAFT','{{provider}}');
insert into public.catalog_subcategories(id,library_id,category_id,code,slug,status,created_by) values('{{ns}}-0004-4000-8000-000000000003','{{ns}}-0004-4000-8000-000000000001','{{ns}}-0004-4000-8000-000000000002','VAT_E2E_SUB_{{RUN}}','vat-e2e-sub-{{run}}','DRAFT','{{provider}}');
insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,status,created_by) values('{{ns}}-0004-4000-8000-000000000004','{{ns}}-0004-4000-8000-000000000001','{{ns}}-0004-4000-8000-000000000003','VAT_E2E_SERVICE_{{RUN}}','vat-e2e-service-{{run}}','DRAFT','{{provider}}');
insert into public.service_requests(id,client_organization_id,library_id,service_id,status,created_by) values('{{ns}}-0005-4000-8000-000000000001','{{ns}}-0002-4000-8000-000000000001','{{ns}}-0004-4000-8000-000000000001','{{ns}}-0004-4000-8000-000000000004','MATCHING','{{provider}}');
insert into public.service_request_versions(id,request_id,client_organization_id,library_id,version_number,description,urgency,currency_code,required_quote_data,required_fields_complete,catalog_snapshot_hash,questionnaire_snapshot_hash,change_reason,content_hash,created_by) values('{{ns}}-0005-4000-8000-000000000002','{{ns}}-0005-4000-8000-000000000001','{{ns}}-0002-4000-8000-000000000001','{{ns}}-0004-4000-8000-000000000001',1,'Demande TVA {{run}}','NORMAL','MAD','{"region_code":"CASABLANCA_SETTAT"}',true,repeat('6',64),repeat('7',64),'Fixture fiscale',repeat('8',64),'{{provider}}');
update public.service_requests set current_version_id='{{ns}}-0005-4000-8000-000000000002' where id='{{ns}}-0005-4000-8000-000000000001';
insert into public.matching_runs(id,request_id,request_version_id,policy_version,status,target_panel_size,started_by,completed_at) values('{{ns}}-0006-4000-8000-000000000001','{{ns}}-0005-4000-8000-000000000001','{{ns}}-0005-4000-8000-000000000002','MATCH-V1','COMPLETED',1,'{{provider}}',now());
insert into public.matching_candidates(id,matching_run_id,provider_organization_id,eligible,score_basis_points,score_explanation,rotation_component) values('{{ns}}-0006-4000-8000-000000000002','{{ns}}-0006-4000-8000-000000000001','{{ns}}-0002-4000-8000-000000000002',true,9000,'{}',50);
insert into public.rfqs(id,request_id,request_version_id,matching_run_id,status,deadline,confidentiality_settings,invited_count,opened_by) values('{{ns}}-0007-4000-8000-000000000001','{{ns}}-0005-4000-8000-000000000001','{{ns}}-0005-4000-8000-000000000002','{{ns}}-0006-4000-8000-000000000001','OPEN',now()+interval'7 days','{"mask_direct_contacts":true,"competitor_offers_visible":false}',1,'{{provider}}');
set local session_replication_role=replica;
insert into public.rfq_providers(id,rfq_id,provider_organization_id,matching_candidate_id,status,responded_at) values('{{ns}}-0008-4000-8000-000000000001','{{ns}}-0007-4000-8000-000000000001','{{ns}}-0002-4000-8000-000000000002','{{ns}}-0006-4000-8000-000000000002','ACCEPTED',now());
set local session_replication_role=origin;

-- Service publié et classement fiscal par les commandes réelles, proposé puis approuvé par deux personnes.
do $$declare r public.service_requests%rowtype;v public.service_request_versions%rowtype;vid uuid:=extensions.gen_random_uuid();context jsonb;proposal jsonb;begin
 select*into r from public.service_requests where id='{{ns}}-0005-4000-8000-000000000001';select*into v from public.service_request_versions where request_id=r.id order by version_number limit 1;
 insert into public.catalog_service_versions(id,service_id,library_id,version,status,name_fr,name_ar,short_description_fr,short_description_ar,long_description_fr,long_description_ar,service_type,unit_label_fr,unit_label_ar,sort_order,change_reason,content_hash,created_by,published_at)values(vid,r.service_id,r.library_id,1,'PUBLISHED','Service fiscal TEST','خدمة اختبار','Service test','خدمة اختبار','Catalogue historique TEST','كتالوج اختبار تاريخي','CONSULTING','Forfait','حزمة',1,'Historical source for quote tax test',v.catalog_snapshot_hash,r.created_by,now()-interval'2 days');
 perform set_config('request.jwt.claims','{"sub":"{{finance}}","role":"authenticated","aal":"aal2"}',true);
 context:=public.get_service_tax_category_mapping_context_v1(vid,'MA',v.currency_code);
 proposal:=public.propose_service_tax_category_mapping_v1(vid,v.catalog_snapshot_hash,context->>'scope_hash','MA',v.currency_code,'VAT_E2E_{{RUN}}',current_date,null,true,'{}','TEST exact source classification',extensions.gen_random_uuid());
 perform set_config('request.jwt.claims','{"sub":"{{super}}","role":"authenticated","aal":"aal2"}',true);
 perform public.decide_service_tax_category_mapping_v1((proposal->>'proposal_id')::uuid,proposal->>'content_hash',true,'TEST/E2E/VAT/{{run}}','Independent TEST classification review');
 perform set_config('request.jwt.claims','',true);
end$$;

insert into public.organization_member_roles(membership_id,role_code) values('{{ns}}-0003-4000-8000-000000000001','PROVIDER_OWNER');
insert into public.provider_profiles(provider_organization_id,company_status,overall_status,activity_summary,team_size,years_experience,partner_contract_status,created_by)
values('{{ns}}-0002-4000-8000-000000000002','VERIFIED','ACTIVE','Sous-traitant personne physique',1,1,'SIGNED','{{provider}}');

insert into public.provider_document_families(id,provider_organization_id,document_kind,code,created_by)
values('{{ns}}-0009-4000-8000-000000000001','{{ns}}-0002-4000-8000-000000000002','FISCAL','CA_ANNUEL','{{provider}}');
insert into public.provider_document_versions(id,family_id,provider_organization_id,version_number,status,storage_object_path,content_hash,metadata,change_reason,submitted_by)
values('{{ns}}-0009-4000-8000-000000000002','{{ns}}-0009-4000-8000-000000000001','{{ns}}-0002-4000-8000-000000000002',1,'SUBMITTED','{{ns}}-0002-4000-8000-000000000002/vat-e2e/{{ns}}.pdf',repeat('a',64),'{"declared_mime_type":"application/pdf","declared_size_bytes":1000}','Justificatif de test','{{provider}}');
with result as (
  insert into private.provider_document_scan_results(upload_id,sequence,result,engine_code,engine_version,computed_sha256,correlation_id)
  select id,1,'CLEAN','TEST_AV','1',declared_sha256,extensions.gen_random_uuid() from public.provider_document_scan_jobs
  where document_version_id='{{ns}}-0009-4000-8000-000000000002' returning id,upload_id
)
update public.provider_document_scan_jobs j set scan_status='CLEAN',scanned_at=now(),current_scan_result_id=result.id from result where j.id=result.upload_id;

-- Identité du sous-traitant vérifiée par les commandes réelles : sans elle, un devis ne peut pas être envoyé.
insert into public.provider_match_profiles(provider_organization_id) values('{{ns}}-0002-4000-8000-000000000002') on conflict do nothing;
insert into public.provider_company_decisions(provider_organization_id,decision_version,company_status,partner_contract_status,reason,rule_version,decided_by,correlation_id)
values('{{ns}}-0002-4000-8000-000000000002',1,'VERIFIED','SIGNED','Revue de test de l’entreprise','TEST-VAT-E2E','{{super}}',extensions.gen_random_uuid());
insert into public.organization_identifiers(organization_id,identifier_type,normalized_value) values
('{{ns}}-0002-4000-8000-000000000002','ICE','{{ice}}'),('{{ns}}-0002-4000-8000-000000000002','IF','{{taxId}}'),('{{ns}}-0002-4000-8000-000000000002','RC','TEST-{{ns}}');
do $$declare kind text;u jsonb;d jsonb;job uuid;context jsonb;actor uuid:='{{super}}';org uuid:='{{ns}}-0002-4000-8000-000000000002';claims text;begin
 claims:=jsonb_build_object('sub',actor,'role','authenticated','aal','aal2')::text;
 foreach kind in array array['LEGAL','FISCAL','INSURANCE'] loop
  perform set_config('request.jwt.claims',claims,true);
  u:=public.begin_provider_document_upload(org,'application/pdf',20);
  insert into storage.objects(bucket_id,name,owner_id,metadata) values('provider-qualification',u->>'storage_object_path',actor::text,'{"mimetype":"application/pdf","size":20}');
  d:=public.record_provider_document_version(org,kind,'IDENTITY_'||kind,jsonb_build_object('issued_on',current_date::text,'expires_on',(current_date+365)::text,'storage_object_path',u->>'storage_object_path','content_hash',repeat('d',64),'metadata',jsonb_build_object('declared_mime_type','application/pdf','declared_size_bytes',20)),array[]::uuid[],'Justificatif d’identité de test','vat-doc-'||kind||'-{{run}}');
  select id into job from public.provider_document_scan_jobs where document_version_id=(d->>'document_version_id')::uuid;
  perform set_config('request.jwt.claims','{"role":"service_role"}',true);
  perform public.record_provider_document_scan_result(job,'CLEAN','SQL_TEST_SCANNER','test-only',repeat('d',64),'vat-scan-'||kind||'-{{run}}');
  perform set_config('request.jwt.claims',claims,true);
  perform public.review_provider_document((d->>'document_version_id')::uuid,'VERIFIED','Revue de test','TEST-VAT-E2E','vat-review-'||kind||'-{{run}}');
 end loop;
 context:=public.get_provider_identity_review_context_v1(org);
 perform public.revalidate_provider_identity_v1(org,(context->>'organization_row_version')::integer,(context->>'profile_row_version')::integer,context->>'identity_hash',(context->>'company_decision_id')::uuid,'Revue d’identité de test avant envoi du devis',extensions.gen_random_uuid());
 perform set_config('request.jwt.claims','',true);
end$$;
