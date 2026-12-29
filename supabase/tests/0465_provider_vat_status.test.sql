-- Statut TVA du sous-traitant : déclaration avec justificatif, validation par la finance, application aux devis.
begin;
set local search_path=public,extensions;
update private.admin_execution_environment_v1 set environment='DEVELOPMENT' where singleton;
select plan(54);
grant usage on schema extensions to authenticated;
grant execute on all functions in schema extensions to authenticated;

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('fa010000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','vat-provider-465@example.invalid','',now(),'{}','{}',now(),now());
insert into public.tax_categories(code,name_fr,name_ar,description_fr,description_ar,category_kind,status)
values('VAT_TEST_SERVICE','Devis test TVA','اختبار الضريبة','Catégorie fiscale de test','فئة اختبار','SERVICE','ACTIVE');
insert into public.tax_rule_versions(id,jurisdiction_code,category_code,version,rate_basis_points,effective_from,status,professional_validation_status,rule_type,priority,conditions,legal_reference,rounding_strategy,approved_by,approved_at,validation_reference,content_hash,change_reason)
values('fa011000-0000-4000-8000-000000000005','MA','VAT_TEST_SERVICE',1,2000,'2026-01-01','ACTIVE','VALIDATED','VAT',100,'{}','Référence fiscale de test','HALF_AWAY_FROM_ZERO_TO_MINOR_UNIT','fa010000-0000-4000-8000-000000000001',now(),'TEST-VALIDATION',repeat('5',64),'Règle valide test');

insert into public.organizations(id,legal_name,display_name,status,created_by) values
('fa012000-0000-4000-8000-000000000001','Client fiscal test','Client fiscal test','ACTIVE','fa010000-0000-4000-8000-000000000001'),
('fa012000-0000-4000-8000-000000000002','Provider fiscal test','Provider fiscal test','ACTIVE','fa010000-0000-4000-8000-000000000001');
insert into public.organization_memberships(id,organization_id,user_id,status) values('fa013000-0000-4000-8000-000000000001','fa012000-0000-4000-8000-000000000002','fa010000-0000-4000-8000-000000000001','ACTIVE');
insert into public.organization_member_roles(membership_id,role_code) values('fa013000-0000-4000-8000-000000000001','PROVIDER_SALES');
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by) values('fa014000-0000-4000-8000-000000000001','QUOTE_TAX','quote-tax','fa012000-0000-4000-8000-000000000001','DRAFT','fa010000-0000-4000-8000-000000000001');
insert into public.catalog_categories(id,library_id,code,slug,status,created_by) values('fa014000-0000-4000-8000-000000000002','fa014000-0000-4000-8000-000000000001','QUOTE_TAX_CAT','quote-tax-cat','DRAFT','fa010000-0000-4000-8000-000000000001');
insert into public.catalog_subcategories(id,library_id,category_id,code,slug,status,created_by) values('fa014000-0000-4000-8000-000000000003','fa014000-0000-4000-8000-000000000001','fa014000-0000-4000-8000-000000000002','QUOTE_TAX_SUB','quote-tax-sub','DRAFT','fa010000-0000-4000-8000-000000000001');
insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,status,created_by) values('fa014000-0000-4000-8000-000000000004','fa014000-0000-4000-8000-000000000001','fa014000-0000-4000-8000-000000000003','QUOTE_TAX_SERVICE','quote-tax-service','DRAFT','fa010000-0000-4000-8000-000000000001');
insert into public.service_requests(id,client_organization_id,library_id,service_id,status,created_by) values('fa015000-0000-4000-8000-000000000001','fa012000-0000-4000-8000-000000000001','fa014000-0000-4000-8000-000000000001','fa014000-0000-4000-8000-000000000004','MATCHING','fa010000-0000-4000-8000-000000000001');
insert into public.service_request_versions(id,request_id,client_organization_id,library_id,version_number,description,urgency,currency_code,required_quote_data,required_fields_complete,catalog_snapshot_hash,questionnaire_snapshot_hash,change_reason,content_hash,created_by) values('fa015000-0000-4000-8000-000000000002','fa015000-0000-4000-8000-000000000001','fa012000-0000-4000-8000-000000000001','fa014000-0000-4000-8000-000000000001',1,'Demande fiscale test','NORMAL','MAD','{"region_code":"CASABLANCA_SETTAT"}',true,repeat('6',64),repeat('7',64),'Fixture fiscale',repeat('8',64),'fa010000-0000-4000-8000-000000000001');
update public.service_requests set current_version_id='fa015000-0000-4000-8000-000000000002' where id='fa015000-0000-4000-8000-000000000001';
insert into public.matching_runs(id,request_id,request_version_id,policy_version,status,target_panel_size,started_by,completed_at) values('fa016000-0000-4000-8000-000000000001','fa015000-0000-4000-8000-000000000001','fa015000-0000-4000-8000-000000000002','MATCH-V1','COMPLETED',1,'fa010000-0000-4000-8000-000000000001',now());
insert into public.matching_candidates(id,matching_run_id,provider_organization_id,eligible,score_basis_points,score_explanation,rotation_component) values('fa016000-0000-4000-8000-000000000002','fa016000-0000-4000-8000-000000000001','fa012000-0000-4000-8000-000000000002',true,9000,'{}',50);
insert into public.rfqs(id,request_id,request_version_id,matching_run_id,status,deadline,confidentiality_settings,invited_count,opened_by) values('fa017000-0000-4000-8000-000000000001','fa015000-0000-4000-8000-000000000001','fa015000-0000-4000-8000-000000000002','fa016000-0000-4000-8000-000000000001','OPEN',now()+interval'7 days','{"mask_direct_contacts":true,"competitor_offers_visible":false}',1,'fa010000-0000-4000-8000-000000000001');
set local session_replication_role=replica;
insert into public.rfq_providers(id,rfq_id,provider_organization_id,matching_candidate_id,status,responded_at) values('fa018000-0000-4000-8000-000000000001','fa017000-0000-4000-8000-000000000001','fa012000-0000-4000-8000-000000000002','fa016000-0000-4000-8000-000000000002','ACCEPTED',now());
set local session_replication_role=origin;

-- Historical published catalogue precondition; fiscal mapping uses real independent commands.
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)select('f2669000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','mapping266-'||i||'@example.invalid',now(),'{}','{}',now(),now()from generate_series(1,2)i;
insert into public.platform_user_roles(user_id,role_code)values('f2669000-0000-4000-8000-000000000001','FINANCE_MANAGER'),('f2669000-0000-4000-8000-000000000002','SUPER_ADMIN');
do $$declare r public.service_requests%rowtype;v public.service_request_versions%rowtype;vid uuid:=extensions.gen_random_uuid();context jsonb;proposal jsonb;claims text:=current_setting('request.jwt.claims',true);begin
 select*into r from public.service_requests where id='fa015000-0000-4000-8000-000000000001';select*into v from public.service_request_versions where request_id=r.id order by version_number limit 1;
 insert into public.catalog_service_versions(id,service_id,library_id,version,status,name_fr,name_ar,short_description_fr,short_description_ar,long_description_fr,long_description_ar,service_type,unit_label_fr,unit_label_ar,sort_order,change_reason,content_hash,created_by,published_at)values(vid,r.service_id,r.library_id,1,'PUBLISHED','Service fiscal TEST','خدمة اختبار','Service test','خدمة اختبار','Catalogue historique TEST','كتالوج اختبار تاريخي','CONSULTING','Forfait','حزمة',1,'Historical source for quote tax test',v.catalog_snapshot_hash,r.created_by,now()-interval'2 days');
 perform set_config('request.jwt.claims','{"sub":"f2669000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
 context:=public.get_service_tax_category_mapping_context_v1(vid,'MA',v.currency_code);
 proposal:=public.propose_service_tax_category_mapping_v1(vid,v.catalog_snapshot_hash,context->>'scope_hash','MA',v.currency_code,'VAT_TEST_SERVICE',current_date,null,true,'{}','TEST exact source classification',extensions.gen_random_uuid());
 perform set_config('request.jwt.claims','{"sub":"f2669000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
 perform public.decide_service_tax_category_mapping_v1((proposal->>'proposal_id')::uuid,proposal->>'content_hash',true,'TEST/266/QUOTE','Independent TEST classification review');
 perform set_config('request.jwt.claims',coalesce(claims,''),true);
end$$;

insert into public.organization_member_roles(membership_id,role_code) values('fa013000-0000-4000-8000-000000000001','PROVIDER_OWNER');
insert into public.organizations(id,legal_name,display_name,status,created_by) values('fa012000-0000-4000-8000-000000000003','Second sous-traitant TVA','Second sous-traitant TVA','ACTIVE','fa010000-0000-4000-8000-000000000001');
insert into public.organization_memberships(id,organization_id,user_id,status) values('fa013000-0000-4000-8000-000000000003','fa012000-0000-4000-8000-000000000003','fa010000-0000-4000-8000-000000000001','ACTIVE');
insert into public.organization_member_roles(membership_id,role_code) values('fa013000-0000-4000-8000-000000000003','PROVIDER_OWNER');
insert into public.provider_profiles(provider_organization_id,company_status,overall_status,activity_summary,team_size,years_experience,partner_contract_status,created_by)
values('fa012000-0000-4000-8000-000000000002','VERIFIED','ACTIVE','Sous-traitant personne physique',1,1,'SIGNED','fa010000-0000-4000-8000-000000000001'),('fa012000-0000-4000-8000-000000000003','VERIFIED','ACTIVE','Sous-traitant ancien assujetti',1,1,'SIGNED','fa010000-0000-4000-8000-000000000001');

-- Justificatifs fiscaux : un propre et un encore en analyse pour le premier, un propre pour le second.
insert into public.provider_document_families(id,provider_organization_id,document_kind,code,created_by)
values('fb000000-0000-4000-8000-000000000001','fa012000-0000-4000-8000-000000000002','FISCAL','CA_ANNUEL','fa010000-0000-4000-8000-000000000001'),('fb000000-0000-4000-8000-000000000002','fa012000-0000-4000-8000-000000000002','FISCAL','CA_EN_ANALYSE','fa010000-0000-4000-8000-000000000001'),('fb000000-0000-4000-8000-000000000003','fa012000-0000-4000-8000-000000000003','FISCAL','CA_ANNUEL','fa010000-0000-4000-8000-000000000001');
insert into public.provider_document_versions(id,family_id,provider_organization_id,version_number,status,storage_object_path,content_hash,metadata,change_reason,submitted_by)
select x.id::uuid,x.family::uuid,x.org::uuid,1,'SUBMITTED',x.org||'/test465/'||x.id||'.pdf',repeat(x.h,64),'{"declared_mime_type":"application/pdf","declared_size_bytes":1000}','Justificatif de test','fa010000-0000-4000-8000-000000000001'
from (values('fb000000-0000-4000-8000-000000000012','fb000000-0000-4000-8000-000000000001','fa012000-0000-4000-8000-000000000002','a'),
 ('fb000000-0000-4000-8000-000000000022','fb000000-0000-4000-8000-000000000002','fa012000-0000-4000-8000-000000000002','b'),
 ('fb000000-0000-4000-8000-000000000032','fb000000-0000-4000-8000-000000000003','fa012000-0000-4000-8000-000000000003','c')) x(id,family,org,h);
with r as (
  insert into private.provider_document_scan_results(upload_id,sequence,result,engine_code,engine_version,computed_sha256,correlation_id)
  select id,1,'CLEAN','TEST_AV','1',declared_sha256,extensions.gen_random_uuid() from public.provider_document_scan_jobs
  where document_version_id in('fb000000-0000-4000-8000-000000000012','fb000000-0000-4000-8000-000000000032') returning id,upload_id
)
update public.provider_document_scan_jobs j set scan_status='CLEAN',scanned_at=now(),current_scan_result_id=r.id from r where j.id=r.upload_id;

create temporary table vat_payload(value jsonb);
insert into vat_payload values(jsonb_build_object('currency','MAD','solution_fr','Solution fiscale','solution_ar','','deliverables',jsonb_build_array('Livrable'),'inclusions','[]'::jsonb,'exclusions','[]'::jsonb,'prerequisites','[]'::jsonb,'warranty_fr','Garantie test','warranty_ar','','correction_terms_fr','Corrections incluses','correction_terms_ar','','sla','{}'::jsonb,'proposed_start_date','2026-09-12','duration_days','10','valid_until',(now()+interval'30 days')::text,'items',jsonb_build_array(jsonb_build_object('line_number','1','item_kind','ONE_TIME','label_fr','Forfait test','label_ar','','quantity','1','unit_code','FORFAIT','unit_price_minor','10000','tax_rule_version_id','fa011000-0000-4000-8000-000000000005','recurrence_interval','')),'options','[]'::jsonb,'expected_current_version_id',null));
create temporary table vat_quotes(label text primary key,value jsonb);
create temporary table vat_frozen(tax_minor bigint,total_minor bigint,content_hash text,basis jsonb);
grant select on vat_payload to authenticated;grant select,insert on vat_quotes to authenticated;

-- Règle proposée en brouillon, seuil et durées portés par la règle.
select ok((select status='DRAFT' and professional_validation_status='PENDING' and rule_type='EXEMPT' and rate_basis_points=0 and conditions->>'annual_turnover_ceiling_minor'='50000000' and conditions->>'reversion_consecutive_years'='3' from public.tax_rule_versions where category_code='PROVIDER_SMALL_BUSINESS_EXEMPTION'),'exemption rule is a draft carrying the ceiling and the reversion period');
select throws_ok($$insert into public.tax_rule_versions(jurisdiction_code,category_code,version,rate_basis_points,effective_from,status,professional_validation_status,rule_type,priority,conditions,legal_reference,rounding_strategy,content_hash,change_reason)values('MA','PROVIDER_SMALL_BUSINESS_EXEMPTION',2,0,'2027-01-01','DRAFT','PENDING','EXEMPT',100,'{}','Référence fiscale de test','HALF_AWAY_FROM_ZERO_TO_MINOR_UNIT',repeat('9',64),'Version sans seuil refusée')$$,'22023','VAT_EXEMPTION_CONDITIONS_REQUIRED','a threshold version cannot omit its ceiling');
select ok(not has_table_privilege('authenticated','public.provider_vat_status_declarations','SELECT') and not has_table_privilege('authenticated','public.provider_vat_status_decisions','INSERT') and (select bool_and(relrowsecurity) from pg_class where oid in('public.provider_vat_status_declarations'::regclass,'public.provider_vat_status_decisions'::regclass)),'status tables are reachable only through commands');
select ok(not has_function_privilege('authenticated','private.resolve_provider_vat_regime_v1(uuid,date)','EXECUTE') and not has_function_privilege('authenticated','private.assert_quote_vat_regime_current_v1(uuid)','EXECUTE') and not has_function_privilege('anon','public.declare_provider_vat_status_v1(uuid,jsonb,text,uuid)','EXECUTE'),'private resolution and anonymous access stay closed');

-- 1) Sans statut validé : devis à 20 %, émis.
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into vat_quotes select 'standard',public.create_quote_revision('fa018000-0000-4000-8000-000000000001',jsonb_set(jsonb_set((select value from vat_payload),'{items,0,tax_rule_version_id}',to_jsonb('fa011000-0000-4000-8000-000000000005'::text)),'{expected_current_version_id}','null'),'Révision standard','vat465-quote-standard');
reset role;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select ok((select qi.tax_rate_basis_points=2000 and qv.tax_minor=2000 and qv.total_minor=12000 and not (qv.calculation_basis ? 'provider_vat_status_snapshot') from public.quote_versions qv join public.quote_items qi on qi.quote_version_id=qv.id where qv.id=(select (value->>'quote_version_id')::uuid from vat_quotes where label='standard')),'a provider without validated status is quoted at the category rate of 20 %');
select is((public.submit_quote_pre_identity_v1((select (value->>'quote_id')::uuid from vat_quotes where label='standard'),(select (value->>'quote_version_id')::uuid from vat_quotes where label='standard'),'vat465-submit-standard'))->>'outcome','QUOTE_SUBMITTED','the 20 % quote is issued');
insert into vat_frozen select tax_minor,total_minor,content_hash,calculation_basis from public.quote_versions where id=(select (value->>'quote_version_id')::uuid from vat_quotes where label='standard');
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into vat_quotes select 'pending',public.create_quote_revision('fa018000-0000-4000-8000-000000000001',jsonb_set(jsonb_set((select value from vat_payload),'{items,0,tax_rule_version_id}',to_jsonb('fa011000-0000-4000-8000-000000000005'::text)),'{expected_current_version_id}',coalesce((select value->'quote_version_id' from vat_quotes where label='standard'),'null')),'Révision pending','vat465-quote-pending');
reset role;

-- 2) Déclaration avec justificatif.
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000002','{"status":"EXEMPT","person_kind":"NATURAL_PERSON","liability_basis":"","effective_from":"2026-01-01","previously_liable":false,"turnover_history":[{"year":2025,"turnover_minor":"30000000"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000022"}','vat465-decl-scan')$$,'55000','VAT_STATUS_EVIDENCE_NOT_CLEAN','an unscanned proof is refused');
select throws_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000002','{"status":"EXEMPT","person_kind":"NATURAL_PERSON","liability_basis":"","effective_from":"2026-01-01","previously_liable":false,"turnover_history":[{"year":2025,"turnover_minor":"30000000"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000032"}','vat465-decl-foreign')$$,'22023','VAT_STATUS_EVIDENCE_REQUIRED','another organisation proof cannot be used');
select throws_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000002','{"status":"EXEMPT","person_kind":"LEGAL_ENTITY","liability_basis":"","effective_from":"2026-01-01","previously_liable":false,"turnover_history":[{"year":2025,"turnover_minor":"30000000"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000012"}','vat465-decl-company')$$,'22023','VAT_STATUS_DECLARATION_INVALID','a company cannot declare the natural person exemption');
select is((public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000002','{"status":"EXEMPT","person_kind":"NATURAL_PERSON","liability_basis":"","effective_from":"2026-01-01","previously_liable":false,"turnover_history":[{"year":2025,"turnover_minor":"30000000"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000012"}','vat465-decl-v1'))->>'outcome','PROVIDER_VAT_STATUS_DECLARED','the natural person declares the exemption with its proof');
select is((public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000002','{"status":"EXEMPT","person_kind":"NATURAL_PERSON","liability_basis":"","effective_from":"2026-01-01","previously_liable":false,"turnover_history":[{"year":2025,"turnover_minor":"30000000"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000012"}','vat465-decl-v1'))->>'version','1','replaying the same command does not create a version');
select throws_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000002','{"status":"EXEMPT","person_kind":"NATURAL_PERSON","liability_basis":"","effective_from":"2026-02-01","previously_liable":false,"turnover_history":[{"year":2025,"turnover_minor":"30000000"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000012"}','vat465-decl-second')$$,'55000','VAT_STATUS_DECLARATION_PENDING','one declaration awaits finance at a time');
reset role;
select throws_ok($$update public.provider_vat_status_declarations set status='LIABLE'$$,'55000',null,'declarations are immutable');
select set_config('vat.exempt_rule',(select id from public.tax_rule_versions where category_code='PROVIDER_SMALL_BUSINESS_EXEMPTION' and version=1)::text,true);
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.create_quote_revision('fa018000-0000-4000-8000-000000000001',jsonb_set(jsonb_set((select value from vat_payload),'{items,0,tax_rule_version_id}',to_jsonb(current_setting('vat.exempt_rule'))),'{expected_current_version_id}',coalesce((select value->'quote_version_id' from vat_quotes where label='pending'),'null')),'Révision early','vat465-quote-early')$$,'22023','QUOTE_TAX_RULE_INVALID','a pending declaration never exempts a quote');
reset role;

-- 3) Validation par la finance.
select set_config('vat.id',(select id from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000002' and version=1)::text,true),set_config('vat.hash',(select content_hash from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000002' and version=1),true);
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.decide_provider_vat_status_v1(current_setting('vat.id')::uuid,'VALIDATED',null,'TEST/VAT/vat465-self','Contrôle du justificatif de chiffre d’affaires',current_setting('vat.hash'),'vat465-self')$$,'42501','VAT_STATUS_FINANCE_AAL2_REQUIRED','the provider cannot validate its own status');
reset role;
set local role authenticated;select set_config('request.jwt.claims','{"sub":"f2669000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.decide_provider_vat_status_v1(current_setting('vat.id')::uuid,'VALIDATED',null,'TEST/VAT/vat465-norule','Contrôle du justificatif de chiffre d’affaires',current_setting('vat.hash'),'vat465-norule')$$,'55000','VAT_EXEMPTION_RULE_UNAVAILABLE','no exemption is validated while the rule awaits the accountant');
select lives_ok($$select public.decide_morocco_tax_rule(null,current_setting('vat.exempt_rule')::uuid,'APPROVE','VALIDATED','TEST/CGI/91-II-3','Validation de test par l’expert-comptable',1,'vat465-rule-approve')$$,'the exemption rule is validated by the governed tax command');
select throws_ok($$select public.decide_provider_vat_status_v1(current_setting('vat.id')::uuid,'VALIDATED',null,'TEST/VAT/vat465-stale','Contrôle du justificatif de chiffre d’affaires',repeat('f',64),'vat465-stale')$$,'PT409','VAT_STATUS_STALE','a decision on a declaration other than the one read is a conflict');
select is((public.decide_provider_vat_status_v1(current_setting('vat.id')::uuid,'VALIDATED',null,'TEST/VAT/vat465-decide-v1','Contrôle du justificatif de chiffre d’affaires',current_setting('vat.hash'),'vat465-decide-v1'))->>'outcome','PROVIDER_VAT_STATUS_VALIDATED','finance validates the exemption');
select ok(jsonb_array_length(public.list_provider_vat_status_reviews_v1()->'items')>=1 and public.list_provider_vat_status_reviews_v1()->'exemption_rule'->>'ceiling_minor'='50000000','finance queue shows the decision and the ceiling in force');
reset role;

-- 4) Application aux devis.
select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.submit_quote_pre_identity_v1((select (value->>'quote_id')::uuid from vat_quotes where label='pending'),(select (value->>'quote_version_id')::uuid from vat_quotes where label='pending'),'vat465-submit-pending')$$,'PT409','QUOTE_VAT_STATUS_CHANGED','a 20 % draft prepared before the exemption cannot be issued');
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.create_quote_revision('fa018000-0000-4000-8000-000000000001',jsonb_set(jsonb_set((select value from vat_payload),'{items,0,tax_rule_version_id}',to_jsonb('fa011000-0000-4000-8000-000000000005'::text)),'{expected_current_version_id}',coalesce((select value->'quote_version_id' from vat_quotes where label='pending'),'null')),'Révision stale-rule','vat465-quote-stale-rule')$$,'22023','QUOTE_TAX_RULE_INVALID','the 20 % rule is refused for an exempt provider');
insert into vat_quotes select 'exempt',public.create_quote_revision('fa018000-0000-4000-8000-000000000001',jsonb_set(jsonb_set((select value from vat_payload),'{items,0,tax_rule_version_id}',to_jsonb(current_setting('vat.exempt_rule'))),'{expected_current_version_id}',coalesce((select value->'quote_version_id' from vat_quotes where label='pending'),'null')),'Révision exempt','vat465-quote-exempt');
reset role;
select ok((select qi.tax_rate_basis_points=0 and qi.tax_minor=0 and qv.tax_minor=0 and qv.total_minor=10000 and qi.tax_rule_version_id=current_setting('vat.exempt_rule')::uuid from public.quote_versions qv join public.quote_items qi on qi.quote_version_id=qv.id where qv.id=(select (value->>'quote_version_id')::uuid from vat_quotes where label='exempt')),'the exempt quote carries no VAT and freezes the exemption rule');
select ok((select calculation_basis->'provider_vat_status_snapshot'->>'status'='EXEMPT' and calculation_basis->'provider_vat_status_snapshot'->>'version'='1' and calculation_basis->'service_tax_policy_snapshot'->>'category_code'='VAT_TEST_SERVICE' from public.quote_versions where id=(select (value->>'quote_version_id')::uuid from vat_quotes where label='exempt')),'the quote records the status version and keeps the service classification');
select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select is((public.submit_quote_pre_identity_v1((select (value->>'quote_id')::uuid from vat_quotes where label='exempt'),(select (value->>'quote_version_id')::uuid from vat_quotes where label='exempt'),'vat465-submit-exempt'))->>'outcome','QUOTE_SUBMITTED','the exempt quote is issued');
select ok((select qv.tax_minor=f.tax_minor and qv.total_minor=f.total_minor and qv.content_hash=f.content_hash and qv.calculation_basis=f.basis from public.quote_versions qv,vat_frozen f where qv.id=(select (value->>'quote_version_id')::uuid from vat_quotes where label='standard')),'the quote issued at 20 % does not change');
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select is(public.list_provider_quote_service_tax_policies_v1('fa012000-0000-4000-8000-000000000002',array['fa018000-0000-4000-8000-000000000001'::uuid])->0->'provider_vat'->'periods'->0->>'regime','EXEMPT','the quote screen receives the validated period');
select is(public.get_provider_vat_status_v1('fa012000-0000-4000-8000-000000000002')->>'current_status','EXEMPT','the provider sees its validated status');
reset role;

-- 5) Échéance : une exonération échue bloque au lieu de supposer un taux.
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000002','{"status":"EXEMPT","person_kind":"NATURAL_PERSON","liability_basis":"","effective_from":"2027-01-01","previously_liable":false,"turnover_history":[{"year":2026,"turnover_minor":"40000000"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000012"}','vat465-decl-v2')$$,'a dated new version is declared');
reset role;
select set_config('vat.id',(select id from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000002' and version=2)::text,true),set_config('vat.hash',(select content_hash from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000002' and version=2),true);
set local role authenticated;select set_config('request.jwt.claims','{"sub":"f2669000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.decide_provider_vat_status_v1(current_setting('vat.id')::uuid,'VALIDATED','2027-03-31','TEST/VAT/vat465-decide-v2','Contrôle du justificatif de chiffre d’affaires',current_setting('vat.hash'),'vat465-decide-v2')$$,'finance bounds the exemption in time');
reset role;
select is(private.resolve_provider_vat_regime_v1('fa012000-0000-4000-8000-000000000002','2027-02-01')->>'status','EXEMPT','exempt within the validated window');
select throws_ok($$select private.resolve_provider_vat_regime_v1('fa012000-0000-4000-8000-000000000002','2027-04-01')$$,'55000','PROVIDER_VAT_STATUS_EXPIRED','an expired exemption blocks the quote');
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select ok(public.list_provider_quote_service_tax_policies_v1('fa012000-0000-4000-8000-000000000002',array['fa018000-0000-4000-8000-000000000001'::uuid])->0->'provider_vat'->'periods' @> '[{"regime":"EXPIRED","starts_on":"2027-04-01"}]','the expired period is announced to the quote screen');
select throws_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000002','{"status":"EXEMPT","person_kind":"NATURAL_PERSON","liability_basis":"","effective_from":"2026-06-01","previously_liable":false,"turnover_history":[{"year":2025,"turnover_minor":"30000000"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000012"}','vat465-decl-backdated')$$,'22023','VAT_STATUS_BACKDATED','a new version cannot rewrite the validated timeline');

-- Clôture par la finance : jamais rétroactive, réservée à la finance, une seule fois.
reset role;
select set_config('vat.id',(select id from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000002' and version=2)::text,true),set_config('vat.hash',(select content_hash from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000002' and version=2),true);
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.end_provider_vat_exemption_v1(current_setting('vat.id')::uuid,'2027-02-15','TEST/VAT/vat465-end-self','Clôture tentée par le sous-traitant',current_setting('vat.hash'),'vat465-end-self')$$,'42501','VAT_STATUS_FINANCE_AAL2_REQUIRED','the provider cannot end an exemption');
select set_config('request.jwt.claims','{"sub":"f2669000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.end_provider_vat_exemption_v1(current_setting('vat.id')::uuid,'2020-01-01','TEST/VAT/vat465-end-past','Clôture rétroactive refusée',current_setting('vat.hash'),'vat465-end-past')$$,'22023','VAT_STATUS_END_INVALID','an ending is never retroactive');
select is((public.end_provider_vat_exemption_v1(current_setting('vat.id')::uuid,'2027-02-15','TEST/VAT/vat465-end','Seuil dépassé constaté par la finance',current_setting('vat.hash'),'vat465-end'))->>'outcome','PROVIDER_VAT_EXEMPTION_ENDED','finance ends the exemption');
select throws_ok($$select public.end_provider_vat_exemption_v1(current_setting('vat.id')::uuid,'2027-02-20','TEST/VAT/vat465-end-2','Seconde clôture refusée par la base',current_setting('vat.hash'),'vat465-end-2')$$,'55000','VAT_STATUS_ALREADY_ENDED','an exemption is ended once');
reset role;
select is(private.resolve_provider_vat_regime_v1('fa012000-0000-4000-8000-000000000002','2027-02-15')->>'status','EXEMPT','exempt until the ending date');
select throws_ok($$select private.resolve_provider_vat_regime_v1('fa012000-0000-4000-8000-000000000002','2027-02-16')$$,'55000','PROVIDER_VAT_STATUS_EXPIRED','after the ending a new declaration is required');
select ok(not has_table_privilege('authenticated','public.provider_vat_status_endings','SELECT') and (select relrowsecurity from pg_class where oid='public.provider_vat_status_endings'::regclass) and not has_function_privilege('anon','public.end_provider_vat_exemption_v1(uuid,date,text,text,text,text,uuid)','EXECUTE'),'endings are reachable only through the finance command');
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);

-- 6) Seuil, retour à l'exonération et option.
select lives_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000003','{"status":"EXEMPT","person_kind":"NATURAL_PERSON","liability_basis":"","effective_from":"2026-01-01","previously_liable":false,"turnover_history":[{"year":2025,"turnover_minor":"50000001"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000032"}','vat465-other-v1')$$,'turnover above the ceiling can be declared for review');
reset role;
select set_config('vat.id',(select id from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000003' and version=1)::text,true),set_config('vat.hash',(select content_hash from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000003' and version=1),true);
set local role authenticated;select set_config('request.jwt.claims','{"sub":"f2669000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.decide_provider_vat_status_v1(current_setting('vat.id')::uuid,'VALIDATED',null,'TEST/VAT/vat465-above','Contrôle du justificatif de chiffre d’affaires',current_setting('vat.hash'),'vat465-above')$$,'55000','VAT_EXEMPTION_TURNOVER_ABOVE_CEILING','one centime above the ceiling is not exempt');
select lives_ok($$select public.decide_provider_vat_status_v1(current_setting('vat.id')::uuid,'REJECTED',null,'TEST/VAT/vat465-reject','Contrôle du justificatif de chiffre d’affaires',current_setting('vat.hash'),'vat465-reject')$$,'finance rejects it');
reset role;
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000003','{"status":"EXEMPT","person_kind":"NATURAL_PERSON","liability_basis":"","effective_from":"2026-01-01","previously_liable":true,"turnover_history":[{"year":2025,"turnover_minor":"30000000"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000032"}','vat465-other-v2')$$,'a formerly liable person declares again');
reset role;
select set_config('vat.id',(select id from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000003' and version=2)::text,true),set_config('vat.hash',(select content_hash from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000003' and version=2),true);
set local role authenticated;select set_config('request.jwt.claims','{"sub":"f2669000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.decide_provider_vat_status_v1(current_setting('vat.id')::uuid,'VALIDATED',null,'TEST/VAT/vat465-short','Contrôle du justificatif de chiffre d’affaires',current_setting('vat.hash'),'vat465-short')$$,'55000','VAT_EXEMPTION_TURNOVER_HISTORY_INCOMPLETE','returning to the exemption requires three consecutive years');
select lives_ok($$select public.decide_provider_vat_status_v1(current_setting('vat.id')::uuid,'REJECTED',null,'TEST/VAT/vat465-reject-2','Contrôle du justificatif de chiffre d’affaires',current_setting('vat.hash'),'vat465-reject-2')$$,'rejected for incomplete history');
reset role;
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000003','{"status":"LIABLE","person_kind":"NATURAL_PERSON","liability_basis":"OPTION","effective_from":"2025-01-01","option_filed_on":"2024-12-03","previously_liable":false,"turnover_history":[],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000032"}','vat465-option-early')$$,'22023','VAT_OPTION_EFFECT_DELAY','an option cannot take effect before the delay after its filing');
select throws_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000003','{"status":"LIABLE","person_kind":"NATURAL_PERSON","liability_basis":"OPTION","effective_from":"2025-01-01","previously_liable":false,"turnover_history":[],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000032"}','vat465-option-nodate')$$,'22023','VAT_STATUS_DECLARATION_INVALID','an option states when it was filed');
select lives_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000003','{"status":"LIABLE","person_kind":"NATURAL_PERSON","liability_basis":"OPTION","effective_from":"2025-01-01","option_filed_on":"2024-11-01","previously_liable":false,"turnover_history":[{"year":2025,"turnover_minor":"30000000"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000032"}','vat465-other-v3')$$,'option for liability is declared');
reset role;
select set_config('vat.id',(select id from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000003' and version=3)::text,true),set_config('vat.hash',(select content_hash from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000003' and version=3),true);
set local role authenticated;select set_config('request.jwt.claims','{"sub":"f2669000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.decide_provider_vat_status_v1(current_setting('vat.id')::uuid,'VALIDATED',null,'TEST/VAT/vat465-option','Contrôle du justificatif de chiffre d’affaires',current_setting('vat.hash'),'vat465-option')$$,'option validated');
reset role;
select ok((private.resolve_provider_vat_regime_v1('fa012000-0000-4000-8000-000000000003','2026-09-12')->>'line_category_code') is null,'a liable provider keeps the service category rate');
set local role authenticated;select set_config('request.jwt.claims','{"sub":"fa010000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select lives_ok($$select public.declare_provider_vat_status_v1('fa012000-0000-4000-8000-000000000003','{"status":"EXEMPT","person_kind":"NATURAL_PERSON","liability_basis":"","effective_from":"2026-01-01","previously_liable":false,"turnover_history":[{"year":2025,"turnover_minor":"100"},{"year":2024,"turnover_minor":"100"},{"year":2023,"turnover_minor":"100"}],"evidence_document_version_id":"fb000000-0000-4000-8000-000000000032"}','vat465-other-v4')$$,'exemption requested during the option period');
reset role;
select set_config('vat.id',(select id from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000003' and version=4)::text,true),set_config('vat.hash',(select content_hash from public.provider_vat_status_declarations where provider_organization_id='fa012000-0000-4000-8000-000000000003' and version=4),true);
set local role authenticated;select set_config('request.jwt.claims','{"sub":"f2669000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.decide_provider_vat_status_v1(current_setting('vat.id')::uuid,'VALIDATED',null,'TEST/VAT/vat465-locked','Contrôle du justificatif de chiffre d’affaires',current_setting('vat.hash'),'vat465-locked')$$,'55000','VAT_OPTION_MINIMUM_PERIOD','the option holds for its minimum period');
reset role;
select * from finish();
rollback;
