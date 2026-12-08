-- Matching and eligibility share one rule; requests and consultations have a way out (audit 2026-12-07).
-- 1. private.provider_request_match_reasons_v1 is the single exclusion rule: the live eligibility
--    snapshot (expiries, global and service restrictions, service capacity) plus the request facts
--    (same organization, financial/quality flags, region, certifications). Matching and RFQ opening
--    both use it, so a provider counted eligible by matching is invited at opening (PR-1, PR-2, PR-4,
--    PR-7, CL-3).
-- 2. Matching can be run again from NO_PROVIDER_AVAILABLE and MATCHING, and from RFQ_OPEN once the
--    deadline passed with no quote (the consultation expires); re-consultations get the next
--    version number (CL-2, CL-4, PR-3).
-- 3. Lifting a service restriction restores the current qualification decision (PR-4).
-- 4. A quote selection closes the competition: other live quotes become NOT_SELECTED and can no
--    longer be revised or submitted (CL-4).

begin;
create or replace function private.provider_request_match_reasons_v1(p_provider_organization_id uuid, p_service_id uuid, p_client_organization_id uuid, p_region_code text)
 returns text[]
 language plpgsql
 stable security definer
 set search_path to 'pg_catalog', 'public', 'private'
as $function$
declare
 snapshot jsonb:=private.provider_service_eligibility_snapshot(p_provider_organization_id,p_service_id);
 reasons text[];
 global_capacity text;
 profile public.provider_match_profiles%rowtype;
 service_profile public.provider_service_match_profiles%rowtype;
begin
 -- The live eligibility snapshot is the authority: organization, company, identity, partner
 -- contract and document expiry, qualification, per-service then global capacity, every
 -- imposed human restriction (including global suspension) and overdue invoices.
 select coalesce(array_agg(reason.value order by reason.ordinality),'{}') into reasons
 from jsonb_array_elements_text(snapshot->'reasons') with ordinality reason(value,ordinality);
 -- New requests stop when either the service capacity or the provider-wide availability (the
 -- home dashboard toggle) is not AVAILABLE/LIMITED; an undeclared global availability defers to
 -- the service capacity.
 select version.capacity_status into global_capacity from public.provider_capacity_versions version
 where version.provider_organization_id=p_provider_organization_id and version.service_id is null and version.effective_from<=statement_timestamp()
   and(version.effective_until is null or version.effective_until>statement_timestamp())
 order by version.version_number desc limit 1;
 if coalesce(snapshot->>'capacity_status','NOT_DECLARED') not in('AVAILABLE','LIMITED') or(global_capacity is not null and global_capacity not in('AVAILABLE','LIMITED'))then
  reasons:=array_append(reasons,'CAPACITY_UNAVAILABLE');
 end if;
 select * into profile from public.provider_match_profiles where provider_organization_id=p_provider_organization_id;
 select * into service_profile from public.provider_service_match_profiles where provider_organization_id=p_provider_organization_id and service_id=p_service_id;
 if p_provider_organization_id=p_client_organization_id then reasons:=array_append(reasons,'SAME_ORGANIZATION');end if;
 if profile.provider_organization_id is null then reasons:=array_append(reasons,'MATCH_PROFILE_MISSING');
 else
  if profile.financial_status<>'OK' then reasons:=array_append(reasons,'FINANCIAL_RESTRICTED');end if;
  if profile.quality_status<>'OK' then reasons:=array_append(reasons,'QUALITY_RESTRICTED');end if;
  if not(coalesce(p_region_code,'')=any(coalesce(profile.region_codes,'{}'::text[]))) then reasons:=array_append(reasons,'REGION_MISMATCH');end if;
 end if;
 if service_profile.provider_organization_id is not null and not service_profile.required_certifications_valid then reasons:=array_append(reasons,'CERTIFICATIONS_INVALID');end if;
 return reasons;
end$function$;
revoke all on function private.provider_request_match_reasons_v1(uuid,uuid,uuid,text) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.run_service_request_matching(p_request_id uuid, p_policy_version text, p_target_panel_size integer, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$declare v_actor uuid:=auth.uid();v_request public.service_requests%rowtype;v_version public.service_request_versions%rowtype;v_policy public.matching_policy_versions%rowtype;v_hash text;v_command uuid;v_replay jsonb;v_run uuid:=extensions.gen_random_uuid();v_eligible integer;v_response jsonb;v_previous_status text;begin
 select * into v_request from public.service_requests where id=p_request_id;if not found or not private.can_manage_client_request(v_request.client_organization_id,v_actor) then raise exception 'REQUEST_SCOPE_DENIED' using errcode='42501';end if;
 select * into v_policy from public.matching_policy_versions where policy_version=p_policy_version and statement_timestamp()>=effective_from and(effective_until is null or statement_timestamp()<effective_until);if not found then raise exception 'MATCHING_POLICY_NOT_ACTIVE' using errcode='22023';end if;
 if p_target_panel_size is not null and p_target_panel_size not between 1 and 100 then raise exception 'INVALID_PANEL_TARGET' using errcode='22023';end if;
 v_hash:=encode(extensions.digest(convert_to(jsonb_build_object('operation','rfq.matching.run.v1','request_id',p_request_id,'policy',p_policy_version,'target',coalesce(p_target_panel_size,v_policy.target_panel_size))::text,'UTF8'),'sha256'),'hex');select b.command_id,b.response_body into v_command,v_replay from private.begin_rfq_command(v_actor,'rfq.matching.run',p_idempotency_key,v_hash)b;
 perform pg_advisory_xact_lock(hashtextextended('service-request:'||p_request_id::text,0));select * into v_request from public.service_requests where id=p_request_id for update;if v_replay is not null then return v_replay;end if;v_previous_status:=v_request.status;
 -- A consultation whose deadline passed without any quote expires, and the request is matched again.
 if v_request.status='RFQ_OPEN' and exists(select 1 from public.rfqs r where r.request_id=p_request_id and r.status='OPEN' and r.deadline<=statement_timestamp())
   and not exists(select 1 from public.rfqs r where r.request_id=p_request_id and r.status='OPEN' and r.deadline>statement_timestamp())
   and not exists(select 1 from public.quotes q join public.rfqs r on r.id=q.rfq_id where r.request_id=p_request_id and q.status in('SUBMITTED','REVISED','REVISION_REQUESTED','SELECTED')) then
  update public.rfqs set status='EXPIRED' where request_id=p_request_id and status='OPEN';
 elsif v_request.status not in('READY','NO_PROVIDER_AVAILABLE','MATCHING') then raise exception 'REQUEST_NOT_READY' using errcode='55000';end if;select * into v_version from public.service_request_versions where id=v_request.current_version_id;
 insert into public.matching_runs(id,request_id,request_version_id,policy_version,target_panel_size,started_by)values(v_run,p_request_id,v_version.id,p_policy_version,coalesce(p_target_panel_size,v_policy.target_panel_size),v_actor);
 with profiles as(select sp.*,p.company_verified,p.documents_valid,p.financial_status,p.quality_status,p.capacity_status,p.region_codes,p.partner_contract_signed,o.status organization_status,
   greatest(0,100-least(100,10*(select count(*) from public.rfq_providers prior where prior.provider_organization_id=p.provider_organization_id and prior.invited_at>=statement_timestamp()-interval '90 days')))::smallint rotation_score
   from public.provider_service_match_profiles sp join public.provider_match_profiles p using(provider_organization_id) join public.organizations o on o.id=p.provider_organization_id where sp.service_id=v_request.service_id), evaluated as(select x.*,private.provider_service_eligibility_snapshot(x.provider_organization_id,v_request.service_id)->>'capacity_status' live_capacity_status,private.provider_request_match_reasons_v1(x.provider_organization_id,v_request.service_id,v_request.client_organization_id,v_version.required_quote_data->>'region_code') reasons from profiles x)
 insert into public.matching_candidates(matching_run_id,provider_organization_id,eligible,exclusion_reasons,score_basis_points,score_explanation,rotation_component)
 select v_run,provider_organization_id,cardinality(reasons)=0,reasons,(service_fit_score*30+quality_score*20+(case live_capacity_status when'AVAILABLE'then 100 when'LIMITED'then 50 else 0 end)*15+historical_delay_score*10+experience_score*10+rotation_score*10+satisfaction_score*5),jsonb_build_object('policy_version',p_policy_version,'service_fit',jsonb_build_object('value',service_fit_score,'weight',30),'quality',jsonb_build_object('value',quality_score,'weight',20),'availability',jsonb_build_object('value',case live_capacity_status when'AVAILABLE'then 100 when'LIMITED'then 50 else 0 end,'weight',15),'historical_delay',jsonb_build_object('value',historical_delay_score,'weight',10),'experience',jsonb_build_object('value',experience_score,'weight',10),'fair_rotation',jsonb_build_object('value',rotation_score,'weight',10),'satisfaction',jsonb_build_object('value',satisfaction_score,'weight',5),'exclusion_reasons',to_jsonb(reasons)),rotation_score from evaluated;
 select count(*) into v_eligible from public.matching_candidates where matching_run_id=v_run and eligible;
 update public.matching_runs set status=case when v_eligible=0 then'NO_CANDIDATE'else'COMPLETED'end,completed_at=clock_timestamp()where id=v_run;update public.service_requests set status=case when v_eligible=0 then'NO_PROVIDER_AVAILABLE'else'MATCHING'end,updated_at=clock_timestamp(),row_version=row_version+1 where id=p_request_id;
 v_response:=jsonb_build_object('outcome',case when v_eligible=0 then'NO_MATCHING_PROVIDER'else'MATCHING_COMPLETED'end,'request_id',p_request_id,'matching_run_id',v_run,'eligible_count',v_eligible,'evaluated_count',(select count(*)from public.matching_candidates where matching_run_id=v_run),'policy_version',p_policy_version,'command_id',v_command);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)values(v_request.client_organization_id,v_actor,'USER','rfq.matching.completed','matching_run',v_run::text,p_correlation_id,jsonb_build_object('request_id',p_request_id,'previous_status',v_previous_status,'eligible_count',v_eligible,'policy_version',p_policy_version,'command_id',v_command),repeat('0',64));insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key,causation_id)values(v_request.client_organization_id,'matching_run',v_run::text,case when v_eligible=0 then'NO_MATCHING_PROVIDER'else'MATCHING_COMPLETED'end,p_correlation_id,jsonb_build_object('request_id',p_request_id,'matching_run_id',v_run,'eligible_count',v_eligible,'policy_version',p_policy_version),p_idempotency_key,v_command);perform private.finish_rfq_command(v_actor,'rfq.matching.run',p_idempotency_key,v_response);return v_response;
end$function$;
CREATE OR REPLACE FUNCTION public.open_service_request_rfq(p_request_id uuid, p_matching_run_id uuid, p_deadline timestamp with time zone, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare v_actor uuid:=auth.uid();v_request public.service_requests%rowtype;v_run public.matching_runs%rowtype;v_hash text;v_command uuid;v_replay jsonb;v_rfq uuid:=extensions.gen_random_uuid();v_invited integer;v_response jsonb;
begin
 if auth.uid()is null or auth.jwt()->>'aal'is distinct from'aal2'then raise exception'RFQ_OPEN_MFA_REQUIRED'using errcode='42501';end if;
 select * into v_request from public.service_requests where id=p_request_id;if not found or not private.can_manage_client_request(v_request.client_organization_id,v_actor) then raise exception 'REQUEST_SCOPE_DENIED' using errcode='42501';end if;


 v_hash:=encode(extensions.digest(convert_to(jsonb_build_object('operation','rfq.open.v2','request_id',p_request_id,'matching_run_id',p_matching_run_id,'deadline',p_deadline)::text,'UTF8'),'sha256'),'hex');select b.command_id,b.response_body into v_command,v_replay from private.begin_rfq_command(v_actor,'rfq.open',p_idempotency_key,v_hash)b;
 if not private.can_manage_client_request(v_request.client_organization_id,v_actor)then raise exception'REQUEST_SCOPE_DENIED'using errcode='42501';end if;
 if v_replay is not null then return v_replay;end if;
 perform pg_advisory_xact_lock(hashtextextended('subscription-financial:'||v_request.client_organization_id::text,0));
 if not private.can_manage_client_request(v_request.client_organization_id,v_actor)then raise exception'REQUEST_SCOPE_DENIED'using errcode='42501';end if;
 if not exists(select 1 from public.organizations where id=v_request.client_organization_id and status='ACTIVE')or not private.client_may_open_new_service_request(v_request.client_organization_id)then raise exception'CLIENT_REQUEST_NOT_ENTITLED'using errcode='42501';end if;
 if p_deadline is null or not isfinite(p_deadline)or p_deadline<=statement_timestamp()+interval'1 hour'then raise exception'INVALID_RFQ_DEADLINE'using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('service-request:'||p_request_id::text,0));select * into v_request from public.service_requests where id=p_request_id for update;if v_replay is not null then return v_replay;end if;if v_request.status<>'MATCHING' then raise exception 'REQUEST_NOT_MATCHED' using errcode='55000';end if;select * into v_run from public.matching_runs where id=p_matching_run_id and request_id=p_request_id and request_version_id=v_request.current_version_id and status='COMPLETED';if not found then raise exception 'MATCHING_RUN_NOT_OPENABLE' using errcode='55000';end if;
 if not private.can_manage_client_request(v_request.client_organization_id,v_actor)then raise exception'REQUEST_SCOPE_DENIED'using errcode='42501';end if;
 if not exists(select 1 from public.organizations where id=v_request.client_organization_id and status='ACTIVE')or not private.client_may_open_new_service_request(v_request.client_organization_id)then raise exception'CLIENT_REQUEST_NOT_ENTITLED'using errcode='42501';end if;
 perform private.assert_stored_client_request_catalog_source_v1(v_request.id,v_actor);
 perform pg_advisory_xact_lock(hashtextextended('rfq-fair-rotation:'||v_request.service_id::text,0));
 insert into public.rfqs(id,request_id,request_version_id,matching_run_id,deadline,invited_count,opened_by,version_number)values(v_rfq,p_request_id,v_request.current_version_id,p_matching_run_id,p_deadline,0,v_actor,(select coalesce(max(prior.version_number),0)+1 from public.rfqs prior where prior.request_id=p_request_id));
 insert into public.rfq_providers(rfq_id,provider_organization_id,matching_candidate_id)
 select v_rfq,c.provider_organization_id,c.id
 from public.matching_candidates c
 join public.provider_match_profiles p on p.provider_organization_id=c.provider_organization_id
 join public.provider_service_match_profiles sp on sp.provider_organization_id=c.provider_organization_id and sp.service_id=v_request.service_id
 join public.organizations o on o.id=c.provider_organization_id
 left join lateral(select count(*)::integer invitation_count,max(prior.invited_at) last_invited_at from public.rfq_providers prior where prior.provider_organization_id=c.provider_organization_id and prior.invited_at>=statement_timestamp()-interval '90 days') history on true
 where c.matching_run_id=p_matching_run_id and c.eligible and cardinality(private.provider_request_match_reasons_v1(c.provider_organization_id,v_request.service_id,v_request.client_organization_id,(select version.required_quote_data->>'region_code' from public.service_request_versions version where version.id=v_request.current_version_id)))=0
 order by (c.score_basis_points-(c.rotation_component::integer*10)) desc,history.invitation_count asc,history.last_invited_at asc nulls first,c.provider_organization_id
 limit v_run.target_panel_size;
 get diagnostics v_invited=row_count;if v_invited=0 then raise exception 'NO_CURRENTLY_ELIGIBLE_PROVIDER' using errcode='55000';end if;update public.rfqs set invited_count=v_invited where id=v_rfq;update public.service_requests set status='RFQ_OPEN',updated_at=clock_timestamp(),row_version=row_version+1 where id=p_request_id;
 v_response:=jsonb_build_object('outcome','RFQ_OPENED','request_id',p_request_id,'rfq_id',v_rfq,'matching_run_id',p_matching_run_id,'invited_count',v_invited,'fair_rotation_policy','FAIR-ROTATION-90D-V2','command_id',v_command);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)values(v_request.client_organization_id,v_actor,'USER','rfq.opened','rfq',v_rfq::text,p_correlation_id,jsonb_build_object('request_id',p_request_id,'matching_run_id',p_matching_run_id,'invited_count',v_invited,'fair_rotation_policy','FAIR-ROTATION-90D-V2','command_id',v_command),repeat('0',64));insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key,causation_id)values(v_request.client_organization_id,'rfq',v_rfq::text,'RFQ_OPENED',p_correlation_id,jsonb_build_object('request_id',p_request_id,'rfq_id',v_rfq,'invited_count',v_invited,'deadline',p_deadline,'fair_rotation_policy','FAIR-ROTATION-90D-V2'),p_idempotency_key,v_command);perform private.finish_rfq_command(v_actor,'rfq.open',p_idempotency_key,v_response);return v_response;
end$function$;
CREATE OR REPLACE FUNCTION public.decide_provider_restriction(p_provider_organization_id uuid, p_service_id uuid, p_restriction_type text, p_action text, p_reason text, p_evidence_refs jsonb, p_rule_version text, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$declare v_actor uuid:=auth.uid();v_hash text;v_command uuid;v_replay jsonb;v_version integer;v_decision uuid;v_response jsonb;v_status text;begin
 if not private.can_decide_provider_qualification(v_actor)then raise exception 'HUMAN_RESTRICTION_DECISION_REQUIRED' using errcode='42501';end if;if not exists(select 1 from public.provider_profiles where provider_organization_id=p_provider_organization_id)or(p_service_id is not null and not exists(select 1 from public.provider_services where provider_organization_id=p_provider_organization_id and service_id=p_service_id))then raise exception 'PROVIDER_SCOPE_NOT_FOUND' using errcode='P0002';end if;if p_restriction_type not in('FINANCIAL','QUALITY','COMPLIANCE','SUSPENSION','TERMINATION_REVIEW')or p_action not in('IMPOSED','LIFTED')or length(btrim(coalesce(p_reason,'')))<3 or jsonb_typeof(p_evidence_refs)<>'array'or jsonb_array_length(p_evidence_refs)=0 or p_rule_version!~'^[A-Z0-9][A-Z0-9._-]{2,79}$'then raise exception 'INVALID_RESTRICTION_DECISION' using errcode='22023';end if;
 v_hash:=encode(extensions.digest(convert_to(jsonb_build_object('operation','provider.restriction.decide.v1','organization_id',p_provider_organization_id,'service_id',p_service_id,'type',p_restriction_type,'action',p_action,'reason',btrim(p_reason),'evidence_refs',p_evidence_refs,'rule_version',p_rule_version)::text,'UTF8'),'sha256'),'hex');select b.command_id,b.response_body into v_command,v_replay from private.begin_provider_qualification_command(v_actor,'provider.restriction.decide',p_idempotency_key,v_hash)b;if v_replay is not null then return v_replay;end if;
 perform pg_advisory_xact_lock(hashtextextended('provider-restriction:'||p_provider_organization_id::text||':'||coalesce(p_service_id::text,'GLOBAL')||':'||p_restriction_type,0));select coalesce(max(decision_version),0)+1 into v_version from public.provider_restriction_decisions where provider_organization_id=p_provider_organization_id and service_id is not distinct from p_service_id and restriction_type=p_restriction_type;insert into public.provider_restriction_decisions(provider_organization_id,service_id,restriction_type,decision_version,action,reason,evidence_refs,rule_version,decided_by,correlation_id)values(p_provider_organization_id,p_service_id,p_restriction_type,v_version,p_action,btrim(p_reason),p_evidence_refs,p_rule_version,v_actor,p_correlation_id)returning id into v_decision;
 if p_service_id is null then v_status:=case when p_action='IMPOSED'and p_restriction_type='FINANCIAL'then'FINANCIAL_RESTRICTED'when p_action='IMPOSED'and p_restriction_type='QUALITY'then'QUALITY_RESTRICTED'when p_action='IMPOSED'and p_restriction_type='COMPLIANCE'then'COMPLIANCE_RESTRICTED'when p_action='IMPOSED'then'SUSPENDED'else'QUALIFICATION_IN_PROGRESS'end;update public.provider_profiles set overall_status=v_status,updated_at=clock_timestamp(),row_version=row_version+1 where provider_organization_id=p_provider_organization_id;update public.provider_match_profiles set financial_status=case when p_restriction_type='FINANCIAL'then case when p_action='IMPOSED'then'RESTRICTED'else'OK'end else financial_status end,quality_status=case when p_restriction_type='QUALITY'then case when p_action='IMPOSED'then'SUSPENDED'else'OK'end else quality_status end,updated_at=clock_timestamp(),row_version=row_version+1 where provider_organization_id=p_provider_organization_id;else update public.provider_service_match_profiles set qualification_status=case when p_action='IMPOSED'then'SUSPENDED'else coalesce((select case when decision.status in('APPROVED','SUSPENDED','REJECTED')then decision.status else'PENDING'end from public.provider_qualifications aggregate join public.provider_qualification_decisions decision on decision.id=aggregate.current_decision_id and decision.qualification_id=aggregate.id where aggregate.provider_organization_id=p_provider_organization_id and aggregate.service_id=p_service_id),'PENDING')end,updated_at=clock_timestamp(),row_version=row_version+1 where provider_organization_id=p_provider_organization_id and service_id=p_service_id;end if;
 v_response:=jsonb_build_object('outcome','PROVIDER_RESTRICTION_DECIDED','restriction_decision_id',v_decision,'decision_version',v_version,'action',p_action,'restriction_type',p_restriction_type,'command_id',v_command);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)values(p_provider_organization_id,v_actor,'USER','provider.restriction.decided','provider_restriction_decision',v_decision::text,p_correlation_id,jsonb_build_object('service_id',p_service_id,'restriction_type',p_restriction_type,'action',p_action,'reason',btrim(p_reason),'evidence_refs',p_evidence_refs,'rule_version',p_rule_version,'command_id',v_command),repeat('0',64));insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key,causation_id)values(p_provider_organization_id,'provider_restriction',v_decision::text,'ProviderRestrictionDecidedV1',p_correlation_id,jsonb_build_object('provider_organization_id',p_provider_organization_id,'service_id',p_service_id,'restriction_type',p_restriction_type,'action',p_action,'rule_version',p_rule_version),p_idempotency_key,v_command);perform private.finish_provider_qualification_command(v_actor,'provider.restriction.decide',p_idempotency_key,v_response);return v_response;
end$function$;
CREATE OR REPLACE FUNCTION public.select_quote(p_quote_id uuid, p_expected_version_id uuid, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'extensions', 'private'
AS $function$
declare v_actor uuid:=auth.uid();v_q public.quotes%rowtype;v_client uuid;v_v public.quote_versions%rowtype;v_hash text;v_existing public.idempotency_keys%rowtype;v_response jsonb;v_now timestamptz:=clock_timestamp();
begin
 if v_actor is null then raise exception'UNAUTHENTICATED'using errcode='42501';end if;
 select q.* into v_q from public.quotes q where q.id=p_quote_id for update;
 if not found then raise exception'QUOTE_NOT_FOUND'using errcode='P0002';end if;
 select sr.client_organization_id into strict v_client from public.rfqs r join public.service_requests sr on sr.id=r.request_id where r.id=v_q.rfq_id;
 if not private.has_org_role(v_client,array['CLIENT_OWNER','CLIENT_ADMIN','CLIENT_BUYER'],v_actor)then raise exception'QUOTE_CLIENT_SCOPE_DENIED'using errcode='42501';end if;
 select * into strict v_v from public.quote_versions where id=p_expected_version_id and quote_id=v_q.id;
 if v_q.status<>'SUBMITTED'or v_q.current_version_id<>p_expected_version_id or v_v.lifecycle_status not in('SUBMITTED','REVISED')or v_v.valid_until<=v_now then raise exception'QUOTE_SELECTION_STALE_OR_INVALID'using errcode='PT409';end if;
 v_hash:=private.canonical_request_hash(jsonb_build_object('operation','quote.select.v1','quote_id',p_quote_id,'version_id',p_expected_version_id));perform pg_advisory_xact_lock(hashtextextended(v_client::text||':quote.select:'||p_idempotency_key,0));
 select * into v_existing from public.idempotency_keys where organization_id=v_client and operation_scope='quote.select'and key=p_idempotency_key;if found then if v_existing.request_hash<>v_hash then raise exception'IDEMPOTENCY_PAYLOAD_MISMATCH'using errcode='22000';end if;if v_existing.status='COMPLETED'then return v_existing.response_body;end if;raise exception'IDEMPOTENCY_IN_PROGRESS'using errcode='55000';end if;
 insert into public.idempotency_keys(organization_id,operation_scope,key,request_hash,created_by,expires_at)values(v_client,'quote.select',p_idempotency_key,v_hash,v_actor,v_now+interval'7 days');
 perform 1 from public.quotes where rfq_id=v_q.rfq_id for update;
 update public.quotes set status='NOT_SELECTED'where rfq_id=v_q.rfq_id and id<>v_q.id and status in('DRAFT','SUBMITTED','REVISION_REQUESTED','REVISED');
 update public.quotes set status='SELECTED',selected_version_id=p_expected_version_id where id=v_q.id;
 v_response:=jsonb_build_object('outcome','QUOTE_SELECTED','quote_id',v_q.id,'quote_version_id',p_expected_version_id,'rfq_id',v_q.rfq_id);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)values(v_client,v_actor,'USER','quote.selected','quote',v_q.id::text,p_correlation_id,jsonb_build_object('quote_version_id',p_expected_version_id,'rfq_id',v_q.rfq_id,'total_minor',v_v.total_minor,'currency',v_v.currency),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload)values(v_client,'quote',v_q.id::text,'QuoteSelectedV1',p_correlation_id,jsonb_build_object('quote_id',v_q.id,'quote_version_id',p_expected_version_id,'rfq_id',v_q.rfq_id,'provider_organization_id',v_q.provider_organization_id));
 update public.idempotency_keys set status='COMPLETED',response_code=200,response_body=v_response,completed_at=clock_timestamp()where organization_id=v_client and operation_scope='quote.select'and key=p_idempotency_key;return v_response;
exception when no_data_found then raise exception'QUOTE_VERSION_NOT_FOUND'using errcode='P0002';end;$function$;
CREATE OR REPLACE FUNCTION public.submit_quote_pre_identity_v1(p_quote_id uuid, p_expected_version_id uuid, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'extensions', 'private'
AS $function$
declare v_actor uuid:=auth.uid();v_q public.quotes%rowtype;v_v public.quote_versions%rowtype;v_hash text;v_existing public.idempotency_keys%rowtype;v_response jsonb;v_now timestamptz:=clock_timestamp();
begin
 if v_actor is null then raise exception'UNAUTHENTICATED'using errcode='42501';end if;
 select q.* into v_q from public.quotes q join public.rfqs r on r.id=q.rfq_id where q.id=p_quote_id and r.status='OPEN'and r.deadline>v_now for update of q;
 if not found then raise exception'QUOTE_NOT_SUBMITTABLE'using errcode='55000';end if;
  if exists(select 1 from public.quotes selected where selected.rfq_id=v_q.rfq_id and selected.status='SELECTED')then raise exception'RFQ_SELECTION_COMPLETED'using errcode='55000';end if;
 if not private.has_org_role(v_q.provider_organization_id,array['PROVIDER_OWNER','PROVIDER_MANAGER','PROVIDER_SALES'],v_actor)then raise exception'QUOTE_PROVIDER_SCOPE_DENIED'using errcode='42501';end if;
 select * into strict v_v from public.quote_versions where id=p_expected_version_id and quote_id=v_q.id for update;
 if v_q.current_version_id<>p_expected_version_id or v_v.lifecycle_status<>'DRAFT' then raise exception'QUOTE_VERSION_STALE'using errcode='PT409';end if;
 if v_v.valid_until<=v_now or not exists(select 1 from public.quote_items where quote_version_id=v_v.id)then raise exception'QUOTE_INCOMPLETE_OR_EXPIRED'using errcode='55000';end if;
 v_hash:=private.canonical_request_hash(jsonb_build_object('operation','quote.submit.v1','quote_id',p_quote_id,'version_id',p_expected_version_id));perform pg_advisory_xact_lock(hashtextextended(v_q.provider_organization_id::text||':quote.submit:'||p_idempotency_key,0));
 select * into v_existing from public.idempotency_keys where organization_id=v_q.provider_organization_id and operation_scope='quote.submit'and key=p_idempotency_key;if found then if v_existing.request_hash<>v_hash then raise exception'IDEMPOTENCY_PAYLOAD_MISMATCH'using errcode='22000';end if;if v_existing.status='COMPLETED'then return v_existing.response_body;end if;raise exception'IDEMPOTENCY_IN_PROGRESS'using errcode='55000';end if;
 insert into public.idempotency_keys(organization_id,operation_scope,key,request_hash,created_by,expires_at)values(v_q.provider_organization_id,'quote.submit',p_idempotency_key,v_hash,v_actor,v_now+interval'7 days');
 update public.quote_versions set lifecycle_status=case when version_number=1 then'SUBMITTED'else'REVISED'end,submitted_at=v_now where id=v_v.id;
 update public.quotes set status='SUBMITTED'where id=v_q.id;
 v_response:=jsonb_build_object('outcome','QUOTE_SUBMITTED','quote_id',v_q.id,'quote_version_id',v_v.id,'version_number',v_v.version_number);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)values(v_q.provider_organization_id,v_actor,'USER','quote.submitted','quote',v_q.id::text,p_correlation_id,jsonb_build_object('quote_version_id',v_v.id,'version_number',v_v.version_number),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload)values(v_q.provider_organization_id,'quote',v_q.id::text,'QuoteSubmittedV1',p_correlation_id,jsonb_build_object('quote_id',v_q.id,'quote_version_id',v_v.id,'rfq_id',v_q.rfq_id));
 update public.idempotency_keys set status='COMPLETED',response_code=200,response_body=v_response,completed_at=clock_timestamp()where organization_id=v_q.provider_organization_id and operation_scope='quote.submit'and key=p_idempotency_key;return v_response;
exception when no_data_found then raise exception'QUOTE_VERSION_NOT_FOUND'using errcode='P0002';end;$function$;
CREATE OR REPLACE FUNCTION public.create_quote_revision_legacy_0156(p_rfq_provider_id uuid, p_payload jsonb, p_change_reason text, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'extensions', 'private'
AS $function$
declare v_actor uuid:=auth.uid();v_rp record;v_quote public.quotes%rowtype;v_version uuid;v_number int;v_line jsonb;v_tax public.tax_rule_versions%rowtype;v_sub bigint;v_tax_minor bigint;v_total_sub bigint:=0;v_total_tax bigint:=0;v_recurring bigint:=0;v_hash text;v_existing public.idempotency_keys%rowtype;v_response jsonb;v_basis jsonb:='[]'::jsonb;v_now timestamptz:=clock_timestamp();
begin
 if v_actor is null then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 perform private.assert_quote_payload(p_payload);
 if length(coalesce(p_idempotency_key,''))not between 8 and 200 or length(btrim(coalesce(p_change_reason,'')))not between 3 and 1000 then raise exception 'QUOTE_COMMAND_INVALID' using errcode='22023';end if;
 select rp.id,rp.rfq_id,rp.provider_organization_id,rp.status provider_status,r.status rfq_status,r.deadline into v_rp from public.rfq_providers rp join public.rfqs r on r.id=rp.rfq_id where rp.id=p_rfq_provider_id for update of rp,r;
 if not found then raise exception 'RFQ_INVITATION_NOT_FOUND' using errcode='P0002';end if;
 if not private.has_org_role(v_rp.provider_organization_id,array['PROVIDER_OWNER','PROVIDER_MANAGER','PROVIDER_SALES'],v_actor) then raise exception 'QUOTE_PROVIDER_SCOPE_DENIED' using errcode='42501';end if;
 if v_rp.provider_status<>'ACCEPTED' or v_rp.rfq_status<>'OPEN' or v_rp.deadline<=v_now then raise exception 'QUOTE_RFQ_NOT_OPEN' using errcode='55000';end if;
 if exists(select 1 from public.quotes selected where selected.rfq_id=v_rp.rfq_id and selected.status='SELECTED')then raise exception 'RFQ_SELECTION_COMPLETED' using errcode='55000';end if;
 v_hash:=private.canonical_request_hash(jsonb_build_object('operation','quote.revision.create.v1','rfq_provider_id',p_rfq_provider_id,'payload',p_payload,'change_reason',btrim(p_change_reason)));
 perform pg_advisory_xact_lock(hashtextextended(v_rp.provider_organization_id::text||':quote.revision.create:'||p_idempotency_key,0));
 select * into v_existing from public.idempotency_keys where organization_id=v_rp.provider_organization_id and operation_scope='quote.revision.create' and key=p_idempotency_key;
 if found then if v_existing.request_hash<>v_hash then raise exception 'IDEMPOTENCY_PAYLOAD_MISMATCH' using errcode='22000';end if;if v_existing.status='COMPLETED'then return v_existing.response_body;end if;raise exception 'IDEMPOTENCY_IN_PROGRESS' using errcode='55000';end if;
 insert into public.idempotency_keys(organization_id,operation_scope,key,request_hash,created_by,expires_at)values(v_rp.provider_organization_id,'quote.revision.create',p_idempotency_key,v_hash,v_actor,v_now+interval'7 days');
 p_payload:=private.quote_payload_with_service_tax_v1(p_rfq_provider_id,p_payload);
 v_hash:=private.canonical_request_hash(jsonb_build_object('operation','quote.revision.create.v1','rfq_provider_id',p_rfq_provider_id,'payload',p_payload,'change_reason',btrim(p_change_reason)));
 select * into v_quote from public.quotes where rfq_id=v_rp.rfq_id and provider_organization_id=v_rp.provider_organization_id for update;
 if not found then insert into public.quotes(rfq_id,rfq_provider_id,provider_organization_id,created_by)values(v_rp.rfq_id,p_rfq_provider_id,v_rp.provider_organization_id,v_actor)returning * into v_quote;
 elsif v_quote.status not in('DRAFT','REVISION_REQUESTED','REVISED','SUBMITTED') then raise exception 'QUOTE_REVISION_NOT_ALLOWED' using errcode='55000';end if;
 perform private.assert_provider_quote_extras_v1(p_payload,v_rp.provider_organization_id,v_quote.current_version_id);
 select coalesce(max(version_number),0)+1 into v_number from public.quote_versions where quote_id=v_quote.id;
 for v_line in select value from jsonb_array_elements(p_payload->'items') order by (value->>'line_number')::int loop
  select * into strict v_tax from public.tax_rule_versions where id=(v_line->>'tax_rule_version_id')::uuid and jurisdiction_code='MA';
  v_sub:=round((v_line->>'quantity')::numeric*(v_line->>'unit_price_minor')::bigint)::bigint;
  v_tax_minor:=private.calculate_tax_minor(v_sub,v_tax.rate_basis_points);
  v_total_sub:=v_total_sub+v_sub;v_total_tax:=v_total_tax+v_tax_minor;
  if v_line->>'item_kind'='RECURRING'then v_recurring:=v_recurring+v_sub;end if;
  v_basis:=v_basis||jsonb_build_array(jsonb_build_object('line_number',(v_line->>'line_number')::int,'tax_rule_version_id',v_tax.id,'tax_rate_basis_points',v_tax.rate_basis_points,'rounding','HALF_AWAY_FROM_ZERO_TO_MINOR_UNIT'));
 end loop;
 insert into public.quote_versions(quote_id,rfq_id,provider_organization_id,version_number,supersedes_id,lifecycle_status,change_reason,currency,solution_fr,solution_ar,deliverables,inclusions,exclusions,prerequisites,warranty_fr,warranty_ar,correction_terms_fr,correction_terms_ar,sla,proposed_start_date,duration_days,valid_until,subtotal_minor,tax_minor,total_minor,recurring_subtotal_minor,calculation_basis,content_hash,created_by)
 values(v_quote.id,v_rp.rfq_id,v_rp.provider_organization_id,v_number,v_quote.current_version_id,case when v_number=1 then'DRAFT'else'DRAFT'end,btrim(p_change_reason),p_payload->>'currency',btrim(p_payload->>'solution_fr'),nullif(btrim(p_payload->>'solution_ar'),''),p_payload->'deliverables',coalesce(p_payload->'inclusions','[]'::jsonb),coalesce(p_payload->'exclusions','[]'::jsonb),coalesce(p_payload->'prerequisites','[]'::jsonb),btrim(p_payload->>'warranty_fr'),nullif(btrim(p_payload->>'warranty_ar'),''),btrim(p_payload->>'correction_terms_fr'),nullif(btrim(p_payload->>'correction_terms_ar'),''),coalesce(p_payload->'sla','{}'::jsonb),(p_payload->>'proposed_start_date')::date,(p_payload->>'duration_days')::int,(p_payload->>'valid_until')::timestamptz,v_total_sub,v_total_tax,v_total_sub+v_total_tax,v_recurring,jsonb_build_object('money','MINOR_UNITS','quantity','NUMERIC_18_4','tax_lines',v_basis)||jsonb_build_object('service_tax_policy_snapshot',p_payload->'service_tax_policy_snapshot'),v_hash,v_actor)returning id into v_version;
 for v_line in select value from jsonb_array_elements(p_payload->'items') order by (value->>'line_number')::int loop
  select * into strict v_tax from public.tax_rule_versions where id=(v_line->>'tax_rule_version_id')::uuid;
  v_sub:=round((v_line->>'quantity')::numeric*(v_line->>'unit_price_minor')::bigint)::bigint;v_tax_minor:=private.calculate_tax_minor(v_sub,v_tax.rate_basis_points);
  insert into public.quote_items(quote_version_id,line_number,item_kind,label_fr,label_ar,quantity,unit_code,unit_price_minor,subtotal_minor,tax_rule_version_id,tax_rate_basis_points,tax_minor,total_minor,recurrence_interval)
  values(v_version,(v_line->>'line_number')::int,v_line->>'item_kind',btrim(v_line->>'label_fr'),nullif(btrim(v_line->>'label_ar'),''),(v_line->>'quantity')::numeric,v_line->>'unit_code',(v_line->>'unit_price_minor')::bigint,v_sub,v_tax.id,v_tax.rate_basis_points,v_tax_minor,v_sub+v_tax_minor,nullif(v_line->>'recurrence_interval',''));
 end loop;

 insert into public.quote_options(quote_version_id,option_key,label_fr,label_ar,amount_minor,currency,included_by_default)
 select v_version,x->>'option_key',btrim(x->>'label_fr'),nullif(btrim(x->>'label_ar'),''),(x->>'amount_minor')::bigint,p_payload->>'currency',false from jsonb_array_elements(coalesce(p_payload->'options','[]'))x;
 insert into public.quote_attachments(quote_version_id,provider_organization_id,document_version_id,title,source_sha256,shared_by)
 select v_version,v_rp.provider_organization_id,d.id,btrim(x->>'title'),d.content_hash,v_actor from jsonb_array_elements(coalesce(p_payload->'attachments','[]'))x join public.provider_document_versions d on d.id=(x->>'document_version_id')::uuid and d.provider_organization_id=v_rp.provider_organization_id;
 update public.quotes set current_version_id=v_version,status=case when v_number=1 then'DRAFT'else'REVISED'end where id=v_quote.id;
 update public.quote_revision_requests set status='FULFILLED',resolved_at=v_now where quote_id=v_quote.id and status='OPEN';
 v_response:=jsonb_build_object('outcome','QUOTE_REVISION_CREATED','quote_id',v_quote.id,'quote_version_id',v_version,'version_number',v_number,'currency',p_payload->>'currency','subtotal_minor',v_total_sub,'tax_minor',v_total_tax,'total_minor',v_total_sub+v_total_tax);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)values(v_rp.provider_organization_id,v_actor,'USER','quote.revision.created','quote_version',v_version::text,p_correlation_id,jsonb_build_object('quote_id',v_quote.id,'version_number',v_number,'content_hash',v_hash),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload)values(v_rp.provider_organization_id,'quote',v_quote.id::text,'QuoteRevisionCreatedV1',p_correlation_id,jsonb_build_object('quote_id',v_quote.id,'quote_version_id',v_version,'rfq_id',v_rp.rfq_id,'version_number',v_number));
 update public.idempotency_keys set status='COMPLETED',response_code=201,response_body=v_response,completed_at=clock_timestamp()where organization_id=v_rp.provider_organization_id and operation_scope='quote.revision.create'and key=p_idempotency_key;
 return v_response;
exception when no_data_found then raise exception 'QUOTE_TAX_RULE_INVALID' using errcode='22023';end;$function$;
commit;
