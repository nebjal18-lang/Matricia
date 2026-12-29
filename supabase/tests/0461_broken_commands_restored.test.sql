begin;
set local search_path=public,extensions,pg_temp;
select no_plan();
grant usage on schema extensions to authenticated,service_role;

-- Ces commandes échouaient à chaque appel sur leur chemin normal : les tests précédents ne
-- vérifiaient que les refus. Chacune est exécutée ici jusqu'au bout, avec des données
-- synthétiques annulées par le rollback.
create function pg_temp.u(n integer) returns uuid language sql immutable as $$ select ('04610000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function pg_temp.h(c text) returns text language sql immutable as $$ select repeat(c,64) $$;
create function pg_temp.act(n integer) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.u(n),'role','authenticated','aal','aal2')::text,true)
$$;
create temp table t461(k text primary key,v jsonb);
grant all on t461 to authenticated,service_role;

insert into auth.users(id,email) values
 (pg_temp.u(1),'admin461@example.invalid'),(pg_temp.u(2),'client461@example.invalid'),(pg_temp.u(3),'provider461@example.invalid');
insert into public.platform_user_roles(user_id,role_code) values
 (pg_temp.u(1),'SUPER_ADMIN'),(pg_temp.u(1),'FINANCE_MANAGER');

set local session_replication_role=replica;
insert into public.organizations(id,legal_name,display_name,country_code,status,created_by) values
 (pg_temp.u(10),'TEST461 Platform','TEST461 Platform','MA','ACTIVE',pg_temp.u(1)),
 (pg_temp.u(11),'TEST461 Client SARL','TEST461 Client','MA','ACTIVE',pg_temp.u(2)),
 (pg_temp.u(12),'TEST461 Franchise','TEST461 Franchise','MA','ACTIVE',pg_temp.u(1)),
 (pg_temp.u(13),'TEST461 Provider','TEST461 Provider','MA','ACTIVE',pg_temp.u(3));
insert into public.organization_memberships(id,organization_id,user_id,status) values
 (pg_temp.u(20),pg_temp.u(11),pg_temp.u(2),'ACTIVE');
insert into public.organization_member_roles(membership_id,role_code,granted_by) values
 (pg_temp.u(20),'CLIENT_OWNER',pg_temp.u(2));

-- 1. Invitation d'un membre
insert into public.organization_invitations(id,organization_id,invited_by,status,expires_at,invited_email) values
 (pg_temp.u(30),pg_temp.u(11),pg_temp.u(2),'PENDING',clock_timestamp()+interval '7 days','invitee461@example.invalid');
insert into public.organization_invitation_roles(invitation_id,role_code) values (pg_temp.u(30),'CLIENT_VIEWER');

-- 2. Droit d'entrée payé par un franchisé
insert into public.franchise_pnl_books(id,library_id,franchise_organization_id,franchise_type,operator_code,currency,opened_under_rule_version_id,status,created_by)
 values (pg_temp.u(40),pg_temp.u(41),pg_temp.u(12),'STANDARD','TEST461','MAD',pg_temp.u(42),'OPEN',pg_temp.u(1));
insert into public.franchise_entry_fee_schedules(id,book_id,rule_version_id,mode,principal_minor,deposit_minor,starts_on,due_on,terms_snapshot,content_hash,created_by)
 values (pg_temp.u(43),pg_temp.u(40),pg_temp.u(42),'UPFRONT',100000,100000,'2026-11-01','2026-12-01','{}',pg_temp.h('4'),pg_temp.u(1));
insert into public.financial_accounts(id,organization_id,code,name,account_type,currency) values
 (pg_temp.u(46),pg_temp.u(12),'T461_CASH','Cash','ASSET','MAD'),
 (pg_temp.u(47),pg_temp.u(12),'T461_FEE','Entry fee','REVENUE','MAD'),
 (pg_temp.u(48),pg_temp.u(12),'T461_TAX','Tax','LIABILITY','MAD');
insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)
 values (pg_temp.u(44),pg_temp.u(12),'FRANCHISE_ENTRY_FEE','MAD','test461','entry-fee',pg_temp.u(45),'2026-11-14 12:00+01','Entry fee payment',pg_temp.u(1));
insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency) values
 (pg_temp.u(12),pg_temp.u(44),pg_temp.u(46),'DEBIT',120000,'MAD'),
 (pg_temp.u(12),pg_temp.u(44),pg_temp.u(47),'CREDIT',100000,'MAD'),
 (pg_temp.u(12),pg_temp.u(44),pg_temp.u(48),'CREDIT',20000,'MAD');
with fee as (
 insert into public.franchise_entry_fee_ledger_entries(schedule_id,entry_type,amount_minor,financial_journal_id,reference_type,reference_id,correlation_id,created_by)
 values (pg_temp.u(43),'PAYMENT',-120000,pg_temp.u(44),'PAYMENT','test461-fee',pg_temp.u(45),pg_temp.u(1)) returning id
) insert into t461 select 'fee',to_jsonb(id) from fee;

-- 3 et 4. Campagnes, calendriers et comptes sociaux
insert into public.brand_kit_versions(id,brand_kit_id,version,payload,content_hash,change_reason,created_by) values
 (pg_temp.u(51),pg_temp.u(49),1,'{"legal_name":"","trade_name":"","primary_colors":[],"tone":"","languages":[],"primary_cta":"","tracked_url":"","required_mentions":[],"forbidden_terms":[],"approved_hashtags":[]}',pg_temp.h('e'),'Fixture 461',pg_temp.u(2));
insert into public.marketing_campaigns(id,organization_id,brand_kit_version_id,mode,title_fr,title_ar,status,audience_snapshot,source_snapshot,approved_by,approved_at,created_by) values
 (pg_temp.u(50),pg_temp.u(11),pg_temp.u(51),'MANUAL','Campagne à approuver','حملة','VALIDATED_BY_RULES','{}','{}',null,null,pg_temp.u(2)),
 (pg_temp.u(70),pg_temp.u(11),pg_temp.u(51),'ASSISTED','Campagne assistée','حملة','VALIDATED_BY_RULES','{}','{}',null,null,pg_temp.u(2)),
 (pg_temp.u(80),pg_temp.u(11),pg_temp.u(51),'AUTOPILOT','Campagne automatique','حملة','APPROVED','{}','{}',pg_temp.u(2),clock_timestamp(),pg_temp.u(2));
insert into public.marketing_content(id,campaign_id,channel,template_version_id,current_version_id) values
 (pg_temp.u(52),pg_temp.u(50),'LINKEDIN',pg_temp.u(53),pg_temp.u(54)),
 (pg_temp.u(71),pg_temp.u(70),'LINKEDIN',pg_temp.u(53),pg_temp.u(72)),
 (pg_temp.u(81),pg_temp.u(80),'LINKEDIN',pg_temp.u(53),pg_temp.u(82));
insert into public.marketing_content_versions(id,content_id,version,language,title_internal,hook,body,cta,hashtags,landing_url,compliance_checks,risk_score,status,content_hash,created_by)
select pg_temp.u(v.id),pg_temp.u(v.content),1,'FR','Titre','Accroche','Texte','Appel','{}','https://example.invalid',
 '{"source":"PASS","brand":"PASS","claims":"PASS","privacy":"PASS","certification":"PASS","promotion":"PASS","duplicate":"PASS","offer":"PASS","price":"PASS","pii":"PASS"}',
 10,v.status,pg_temp.h('5'),pg_temp.u(2)
from (values (54,52,'VALIDATED_BY_RULES'),(72,71,'VALIDATED_BY_RULES'),(82,81,'APPROVED')) v(id,content,status);

insert into public.social_connections(id,organization_id,provider,status,scopes,credential_reference,connected_by) values
 (pg_temp.u(60),pg_temp.u(11),'LINKEDIN','ACTIVE','{w_member_social}','vault:test461-reference',pg_temp.u(2));
insert into public.social_accounts(id,organization_id,connection_id,provider_account_reference,display_name,status) values
 (pg_temp.u(61),pg_temp.u(11),pg_temp.u(60),'urn:li:test461','Compte 461','ACTIVE');
insert into public.social_connection_security_versions(organization_id,social_connection_id,version,provider,status,vault_credential_reference,ciphertext_fingerprint,approved_scopes,created_by) values
 (pg_temp.u(11),pg_temp.u(60),1,'LINKEDIN','ACTIVE','vault:test461-reference',pg_temp.h('6'),'{w_member_social}',pg_temp.u(2));
insert into public.marketing_brand_authorizations(organization_id,decision,authorization_scope,policy_version,evidence_hash,effective_from,decided_by) values
 (pg_temp.u(11),'GRANTED','{SOCIAL_PUBLISHING}','v1',pg_temp.h('7'),clock_timestamp()-interval '1 day',pg_temp.u(2));
insert into public.marketing_consents(organization_id,purpose,decision,policy_version,evidence_hash,decided_by) values
 (pg_temp.u(11),'SOCIAL_PUBLISHING','GRANTED','v1',pg_temp.h('7'),pg_temp.u(2));
insert into public.marketing_schedule_rules(id,organization_id,social_account_id,version,status,timezone,posts_per_month,reels_per_month,generation_day,allowed_slots,max_service_repetition,content_hash,created_by) values
 (pg_temp.u(62),pg_temp.u(11),pg_temp.u(61),1,'ACTIVE','Africa/Casablanca',1,0,1,'[{"dayOfMonth":15,"time":"09:00"}]',1,pg_temp.h('8'),pg_temp.u(2));
insert into public.marketing_schedule_rule_heads(organization_id,social_account_id,current_rule_id,updated_by) values
 (pg_temp.u(11),pg_temp.u(61),pg_temp.u(62),pg_temp.u(2));
insert into public.marketing_calendars(id,organization_id,schedule_rule_id,month_start,status) values
 (pg_temp.u(63),pg_temp.u(11),pg_temp.u(62),date_trunc('month',current_date+interval '2 months')::date,'GENERATED');

-- L'entreprise exige une approbation interne des campagnes.
insert into public.business_approval_policy_versions(id,organization_id,policy_key,resource_type,version,status,minimum_approvals,required_role_codes,effective_from,change_reason,content_hash,created_by,activated_by,activated_at) values
 (pg_temp.u(56),pg_temp.u(11),'MARKETING_CAMPAIGN_APPROVAL','MARKETING_CAMPAIGN',1,'ACTIVE',1,'{CLIENT_OWNER}',clock_timestamp()-interval '1 day','Isolated regression policy',pg_temp.h('b'),pg_temp.u(1),pg_temp.u(2),clock_timestamp());
insert into public.business_approval_requests(id,organization_id,policy_version_id,resource_type,resource_id,payload_hash,requested_by,status) values
 (pg_temp.u(57),pg_temp.u(11),pg_temp.u(56),'MARKETING_CAMPAIGN',pg_temp.u(50)::text,
  private.canonical_request_hash(jsonb_build_object('campaign',pg_temp.u(50),'expected',1)),pg_temp.u(2),'APPROVED');

-- 5. Pièce jointe à une demande d'assistance
insert into public.client_assistance_requests(id,organization_id,created_by,subject,body,status,document_ids,consented_at,idempotency_key,request_hash) values
 (pg_temp.u(90),pg_temp.u(11),pg_temp.u(2),'Assistance 461','Description assez longue','SUBMITTED',array[pg_temp.u(91)],clock_timestamp(),'assist461-key',pg_temp.h('8'));
insert into public.client_compliance_documents(id,compliance_case_id,organization_id,document_type,version,policy_version_id,document_number,issuer,issued_on,original_file_name,file_extension,declared_mime_type,declared_size_bytes,declared_sha256,storage_object_path,status,uploaded_at,reviewed_by,reviewed_at,created_by,scan_status,scanned_at,current_scan_result_id) values
 (pg_temp.u(91),pg_temp.u(92),pg_temp.u(11),'TAX_DOCUMENT',1,pg_temp.u(93),'DOC-461','Issuer 461','2026-01-01','attestation.pdf','pdf','application/pdf',100,pg_temp.h('9'),
  'test461/documents/attestation-0461.pdf','VERIFIED',clock_timestamp(),pg_temp.u(1),clock_timestamp(),pg_temp.u(2),'CLEAN',clock_timestamp(),pg_temp.u(94));
insert into private.client_document_scan_results(id,document_id,organization_id,sequence,result,engine_code,engine_version,computed_sha256,detected_mime_type,detected_size_bytes,scanner_principal,correlation_id) values
 (pg_temp.u(94),pg_temp.u(91),pg_temp.u(11),1,'CLEAN','TEST_ENGINE','1',pg_temp.h('9'),'application/pdf',100,'SUPABASE_SERVICE_ROLE',pg_temp.u(95));

-- 6. Devis retenu et modèles de contrat approuvés
insert into public.service_requests(id,client_organization_id,library_id,service_id,current_version_id,status,created_by) values
 (pg_temp.u(100),pg_temp.u(11),pg_temp.u(41),pg_temp.u(101),pg_temp.u(102),'PROVIDER_SELECTED',pg_temp.u(2));
insert into public.rfqs(id,request_id,request_version_id,matching_run_id,deadline,invited_count,opened_by) values
 (pg_temp.u(103),pg_temp.u(100),pg_temp.u(102),pg_temp.u(104),clock_timestamp()+interval '10 days',1,pg_temp.u(2));
insert into public.quotes(id,rfq_id,rfq_provider_id,provider_organization_id,status,current_version_id,created_by) values
 (pg_temp.u(105),pg_temp.u(103),pg_temp.u(106),pg_temp.u(13),'DRAFT',pg_temp.u(107),pg_temp.u(3));
insert into public.quote_versions(id,quote_id,rfq_id,provider_organization_id,version_number,lifecycle_status,change_reason,currency,solution_fr,deliverables,warranty_fr,correction_terms_fr,proposed_start_date,duration_days,valid_until,subtotal_minor,tax_minor,total_minor,recurring_subtotal_minor,calculation_basis,content_hash,created_by) values
 (pg_temp.u(107),pg_temp.u(105),pg_temp.u(103),pg_temp.u(13),1,'DRAFT','Version initiale','MAD','Solution proposée','["Livrable"]','Garantie','Corrections incluses',current_date+7,5,clock_timestamp()+interval '30 days',1000,200,1200,0,'{}',pg_temp.h('c'),pg_temp.u(3));
insert into public.contract_policy_versions_v1(id,kind,code,version,library_id,service_id,currency,country_code,title_fr,title_ar,data,valid_from,approval_reference,created_by,content_hash) values
 (pg_temp.u(110),'TEMPLATE','TEST461_TEMPLATE',1,pg_temp.u(41),null,null,'MA','Modèle 461','نموذج','{}','2026-01-01','APPROVAL-461-TEMPLATE',pg_temp.u(1),pg_temp.h('a')),
 (pg_temp.u(111),'COMMISSION','TEST461_COMMISSION',1,pg_temp.u(41),pg_temp.u(101),'MAD','MA','Commission 461','عمولة','{"commission_basis_points":2000}','2026-01-01','APPROVAL-461-COMMISSION',pg_temp.u(1),pg_temp.h('d'));
insert into public.contract_policy_decisions_v1(policy_version_id,decision,content_hash,reason,decided_by) values
 (pg_temp.u(110),'APPROVE',pg_temp.h('a'),'Isolated regression approval',pg_temp.u(2)),
 (pg_temp.u(111),'APPROVE',pg_temp.h('d'),'Isolated regression approval',pg_temp.u(2));
set local session_replication_role=origin;

-- 1. Invitation d'un membre : l'envoi de l'e-mail lit l'invitation.
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select lives_ok($$insert into t461 values('invite',public.load_organization_invitation_email_v1(pg_temp.u(30)))$$,'the invitation email can be prepared');
select is((select v->>'organization_name' from t461 where k='invite'),'TEST461 Client','the email names the inviting organisation');

-- 4 (génération automatique).
select lives_ok($$insert into t461 values('generated',public.generate_due_marketing_calendars_v1(date_trunc('month',current_date+interval '1 month')::date))$$,'the monthly calendars are generated');
select lives_ok($$select public.detect_marketing_calendar_shortages_v1(date_trunc('month',current_date+interval '1 month')::date)$$,'the worker can then check for missing content');
reset role;
select is((select status from public.marketing_calendars where organization_id=pg_temp.u(11) and month_start=date_trunc('month',current_date+interval '1 month')::date),'SCHEDULED','the approved autopilot content is scheduled');

set local role authenticated;
-- 2. Droit d'entrée dans la caisse 50/50.
select pg_temp.act(1);
insert into t461 select 'book',public.open_platform_core_pot_book(pg_temp.u(10),'MAD',(select id from public.platform_core_pot_rule_versions where version=1),'pot461-open');
select ok(jsonb_path_exists(public.platform_core_pot_workspace_v1((select (v->>'book_id')::uuid from t461 where k='book')),'$.candidates[*] ? (@.kind == "ENTRY_FEE" && @.journalId == "04610000-0000-4000-8000-000000000044")'),'the screen offers the paid entry fee');
select lives_ok($$select public.ingest_platform_core_pot_sources_v1((select (v->>'book_id')::uuid from t461 where k='book'),pg_temp.u(44),null,(select (v#>>'{}')::bigint from t461 where k='fee'),'Droit d''entrée payé','pot461-entry-fee')$$,'the entry fee enters the pot');
reset role;
select is((select amount_minor from public.platform_core_pot_entries where financial_journal_id=pg_temp.u(44)),100000::bigint,'the pot receives the entry fee without VAT');

-- 3. Approbation d'une campagne soumise à approbation interne.
set local role authenticated;
select pg_temp.act(2);
select lives_ok($$select public.approve_marketing_campaign(pg_temp.u(50),1,'campaign461-approve')$$,'a campaign with an approved internal request can be approved');
reset role;
select is((select status from public.marketing_campaigns where id=pg_temp.u(50)),'APPROVED','the campaign is approved');
select ok((select consumed_at is not null from public.business_approval_requests where id=pg_temp.u(57)),'the internal approval is consumed once');

-- 4 (validation d'un calendrier). La validation groupée ne contourne pas l'approbation interne.
set local role authenticated;
select pg_temp.act(2);
select throws_ok($$select public.approve_assisted_marketing_calendar_v1(pg_temp.u(63),1,'calendar461-blocked')$$,'42501','APPROVED_BUSINESS_REQUEST_REQUIRED','an internal approval rule blocks the one-click approval');
reset role;
select is((select status from public.marketing_campaigns where id=pg_temp.u(70)),'VALIDATED_BY_RULES','no campaign was approved around the internal rule');
set local session_replication_role=replica;
update public.business_approval_policy_versions set status='RETIRED' where id=pg_temp.u(56);
set local session_replication_role=origin;
set local role authenticated;
select pg_temp.act(2);
select lives_ok($$insert into t461 values('calendar',public.approve_assisted_marketing_calendar_v1(pg_temp.u(63),1,'calendar461-approve'))$$,'the assisted calendar can be approved');
select is((select (v->>'scheduledPosts')::integer from t461 where k='calendar'),1,'one publication is scheduled');

-- 5. Pièce jointe d'une demande d'assistance.
select lives_ok($$insert into t461 values('document',public.authorize_client_assistance_document(pg_temp.u(90),pg_temp.u(91)))$$,'the attached document can be opened');
select is((select v->>'outcome' from t461 where k='document'),'CLIENT_DOCUMENT_AUTHORIZED','the download is authorised');

-- 8. Nouvelle invitation d'un candidat franchisé déjà invité.
select pg_temp.act(1);
select lives_ok($$insert into t461 values('first',public.open_franchise_application_invite_v1('Candidat 461','candidate461@example.invalid','CASABLANCA_SETTAT','IT — Informatique','Première invitation du candidat','fr','invite461-first'))$$,'a candidate can be invited');
select lives_ok($$insert into t461 values('again',public.open_franchise_application_invite_v1('Candidat 461','candidate461@example.invalid','CASABLANCA_SETTAT','IT — Informatique','Relance du même candidat','fr','invite461-again'))$$,'the same candidate can be invited again');
select is((select v->>'application_id' from t461 where k='again'),(select v->>'application_id' from t461 where k='first'),'the second invitation reuses the same application');

-- 7. Supervision d'administration.
select lives_ok($$insert into t461 values('overview',public.list_admin_v41_overview(50))$$,'the supervision page can be read');
select is((select jsonb_array_length(v->'modules') from t461 where k='overview'),13,'every supervised module is returned');

-- 6. Préparation d'un contrat soumis à approbation interne.
reset role;
create function pg_temp.source() returns text language sql as $$
 select private.client_approval_command_source_v1(pg_temp.u(11),'CONTRACT_GENERATION',jsonb_build_object('request_id',pg_temp.u(100),'quote_version_id',pg_temp.u(107),'template_version_id',pg_temp.u(110),'commission_policy_version_id',pg_temp.u(111)))
$$;
select lives_ok($$insert into t461 values('source',to_jsonb(pg_temp.source()))$$,'the contract source can be fingerprinted');
set local session_replication_role=replica;
delete from public.contract_policy_decisions_v1 where policy_version_id=pg_temp.u(110);
set local session_replication_role=origin;
select isnt(pg_temp.source(),(select v#>>'{}' from t461 where k='source'),'a template that loses its approval changes the fingerprint');

select * from finish();
rollback;
