-- Plan de correction globale 1.5 (audit S4) : dix-neuf fonctions SECURITY DEFINER prenaient un verrou de
-- ligne (SELECT ... FOR UPDATE) avant de vérifier l'appelant. En SECURITY DEFINER le verrou passe
-- au-dessus de la RLS : un utilisateur connecté qui connaît l'identifiant d'une ligne d'un autre
-- locataire pouvait la verrouiller le temps d'un appel qui échoue ensuite.
-- Correction, identique pour chaque fonction : le contrôle d'appelant existant est rejoué sur une lecture
-- sans verrou, avant le verrou ; le verrou et le contrôle d'origine restent ensuite à l'identique
-- (même erreur, même code SQLSTATE). Pour les deux invitations, c'est la validation du jeton
-- (fonction de lecture seule) qui passe avant le verrou ; pour les deux fonctions de fichiers de
-- demande d'accès, c'est le contrôle de personnel et de demande vérifiée.
-- Chaque fonction est corrigée en place : la migration échoue bruyamment si le texte visé a bougé
-- (la base visée diffère de celle du dépôt) et ne fait rien pour une fonction déjà corrigée.
begin;
do $migration$
declare
  r record;
  def text;
  old_t text;
  pre_t text;
begin
  for r in select * from (values
    ('public.accept_delivery_version_v1(uuid,integer,jsonb,text,uuid)'::regprocedure, $seg$select*into d from public.deliverables where id=p_deliverable_id for update;
 select*into m from public.missions where id=d.mission_id;
 if auth.uid()is null or m.id is null or not private.has_org_role(m.client_organization_id,array['CLIENT_OWNER','CLIENT_ADMIN'],auth.uid())then raise exception'DELIVERY_ACCEPT_DENIED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into d from public.deliverables where id=p_deliverable_id;
 select*into m from public.missions where id=d.mission_id;
 if auth.uid()is null or m.id is null or not private.has_org_role(m.client_organization_id,array['CLIENT_OWNER','CLIENT_ADMIN'],auth.uid())then raise exception'DELIVERY_ACCEPT_DENIED'using errcode='42501';end if;
 $seg$),
    ('public.acknowledge_my_dsr_response_v1(uuid,uuid,text)'::regprocedure, $seg$select*into d from public.data_subject_requests where id=r.request_id for update;
 if auth.uid()is null or auth.jwt()->>'aal'is distinct from'aal2'or auth.uid()is distinct from r.subject_user_id or d.verified_at is null then raise exception'DSR_VERIFIED_SUBJECT_REQUIRED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into d from public.data_subject_requests where id=r.request_id;
 if auth.uid()is null or auth.jwt()->>'aal'is distinct from'aal2'or auth.uid()is distinct from r.subject_user_id or d.verified_at is null then raise exception'DSR_VERIFIED_SUBJECT_REQUIRED'using errcode='42501';end if;
 $seg$),
    ('public.acknowledge_my_dsr_restriction_v1(uuid,uuid,text)'::regprocedure, $seg$select*into d from public.data_subject_requests where id=a.request_id for update;
 if auth.uid()is null or auth.jwt()->>'aal'is distinct from'aal2'or a.id is null or auth.uid()is distinct from a.subject_user_id or d.verified_at is null then raise exception'DSR_VERIFIED_SUBJECT_REQUIRED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into d from public.data_subject_requests where id=a.request_id;
 if auth.uid()is null or auth.jwt()->>'aal'is distinct from'aal2'or a.id is null or auth.uid()is distinct from a.subject_user_id or d.verified_at is null then raise exception'DSR_VERIFIED_SUBJECT_REQUIRED'using errcode='42501';end if;
 $seg$),
    ('public.cancel_dsr_redacted_file_upload_v1(uuid,text)'::regprocedure, $seg$select*into u from public.dsr_redacted_file_uploads_v1 where id=p_upload_id for update;perform private.dsr_verified_file_request_v1(u.request_id,true);$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into u from public.dsr_redacted_file_uploads_v1 where id=p_upload_id;perform private.dsr_verified_file_request_v1(u.request_id,true);
 $seg$),
    ('public.confirm_my_dsr_scope_v1(uuid,text[],text)'::regprocedure, $seg$select*into d from public.data_subject_requests where id=p_request_id for update;
 if auth.uid()is null or auth.jwt()->>'aal'is distinct from'aal2'or d.id is null or d.status<>'IN_REVIEW'or d.request_type not in('ACCESS','PORTABILITY')or d.verified_at is null or private.dsr_account_subject_v1(d.id)is distinct from auth.uid()then raise exception'DSR_VERIFIED_SUBJECT_REQUIRED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into d from public.data_subject_requests where id=p_request_id;
 if auth.uid()is null or auth.jwt()->>'aal'is distinct from'aal2'or d.id is null or d.status<>'IN_REVIEW'or d.request_type not in('ACCESS','PORTABILITY')or d.verified_at is null or private.dsr_account_subject_v1(d.id)is distinct from auth.uid()then raise exception'DSR_VERIFIED_SUBJECT_REQUIRED'using errcode='42501';end if;
 $seg$),
    ('public.confirm_my_processing_restriction_scope_v1(uuid,text,text[],text)'::regprocedure, $seg$select*into d from public.data_subject_requests where id=p_request_id for update;
 if auth.uid()is null or auth.jwt()->>'aal'is distinct from'aal2'or d.id is null or d.request_type<>'RESTRICTION'or d.status<>'IN_REVIEW'or d.verified_at is null or private.dsr_account_subject_v1(d.id)is distinct from auth.uid()then raise exception'DSR_VERIFIED_SUBJECT_REQUIRED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into d from public.data_subject_requests where id=p_request_id;
 if auth.uid()is null or auth.jwt()->>'aal'is distinct from'aal2'or d.id is null or d.request_type<>'RESTRICTION'or d.status<>'IN_REVIEW'or d.verified_at is null or private.dsr_account_subject_v1(d.id)is distinct from auth.uid()then raise exception'DSR_VERIFIED_SUBJECT_REQUIRED'using errcode='42501';end if;
 $seg$),
    ('public.confirm_provider_receipt_declaration_v1(uuid,boolean,text)'::regprocedure, $seg$select*into d from public.provider_financial_declarations_v1 where id=p_declaration_id for update;
 if d.id is null or d.kind<>'PAYABLE'or not private.has_org_role(d.client_organization_id,array['CLIENT_OWNER','CLIENT_ADMIN','CLIENT_ACCOUNTING'],auth.uid())or d.declared_by=auth.uid()or private.is_active_org_member(d.provider_organization_id,auth.uid())then raise exception'CLIENT_RECEIPT_CONFIRMATION_DENIED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into d from public.provider_financial_declarations_v1 where id=p_declaration_id;
 if d.id is null or d.kind<>'PAYABLE'or not private.has_org_role(d.client_organization_id,array['CLIENT_OWNER','CLIENT_ADMIN','CLIENT_ACCOUNTING'],auth.uid())or d.declared_by=auth.uid()or private.is_active_org_member(d.provider_organization_id,auth.uid())then raise exception'CLIENT_RECEIPT_CONFIRMATION_DENIED'using errcode='42501';end if;
 $seg$),
    ('public.create_quote_revision(uuid,jsonb,text,text,uuid)'::regprocedure, $seg$select provider_organization_id,rfq_id into org,rfq from public.rfq_providers where id=p_rfq_provider_id for update;
 if auth.uid()is null or org is null or not private.has_org_role(org,array['PROVIDER_OWNER','PROVIDER_MANAGER','PROVIDER_SALES'],auth.uid())then raise exception'QUOTE_PROVIDER_SCOPE_DENIED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select provider_organization_id,rfq_id into org,rfq from public.rfq_providers where id=p_rfq_provider_id;
 if auth.uid()is null or org is null or not private.has_org_role(org,array['PROVIDER_OWNER','PROVIDER_MANAGER','PROVIDER_SALES'],auth.uid())then raise exception'QUOTE_PROVIDER_SCOPE_DENIED'using errcode='42501';end if;
 $seg$),
    ('public.create_service_request_from_opportunity(uuid,jsonb,text,uuid)'::regprocedure, $seg$select * into opportunity from public.diagnostic_opportunities where id=p_opportunity_id for update;
  if auth.uid() is null or not found or not private.can_manage_client_request(opportunity.organization_id,auth.uid()) then
    raise exception 'OPPORTUNITY_REQUEST_SCOPE_DENIED' using errcode='42501';
  end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select * into opportunity from public.diagnostic_opportunities where id=p_opportunity_id;
  if auth.uid() is null or not found or not private.can_manage_client_request(opportunity.organization_id,auth.uid()) then
    raise exception 'OPPORTUNITY_REQUEST_SCOPE_DENIED' using errcode='42501';
  end if;
 $seg$),
    ('public.decide_provider_closing_policy_v1(uuid,boolean,text)'::regprocedure, $seg$select*into p from public.provider_closing_policies_v1 where id=p_policy_id for update;
 if not private.provider_finance_reviewer_v1()or p.id is null or p.created_by=auth.uid()or private.is_active_org_member(p.provider_organization_id,auth.uid())then raise exception'INDEPENDENT_FINANCE_REVIEW_REQUIRED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into p from public.provider_closing_policies_v1 where id=p_policy_id;
 if not private.provider_finance_reviewer_v1()or p.id is null or p.created_by=auth.uid()or private.is_active_org_member(p.provider_organization_id,auth.uid())then raise exception'INDEPENDENT_FINANCE_REVIEW_REQUIRED'using errcode='42501';end if;
 $seg$),
    ('public.dispute_provider_billing_line_v1(uuid,uuid,text)'::regprocedure, $seg$select*into p from public.provider_billing_periods_v1 where provider_billing_periods_v1.id=p_period_id for update;
 if p.id is null or not private.has_org_role(p.provider_organization_id,array['PROVIDER_OWNER','PROVIDER_ACCOUNTING'],auth.uid())then raise exception'LINE_DISPUTE_DENIED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into p from public.provider_billing_periods_v1 where provider_billing_periods_v1.id=p_period_id;
 if p.id is null or not private.has_org_role(p.provider_organization_id,array['PROVIDER_OWNER','PROVIDER_ACCOUNTING'],auth.uid())then raise exception'LINE_DISPUTE_DENIED'using errcode='42501';end if;
 $seg$),
    ('public.issue_provider_credit_note(uuid,text,date,bigint,bigint,text,text,uuid)'::regprocedure, $seg$select*into invoice from public.provider_invoices where id=p_invoice_id for update;
 if invoice.id is null or not private.provider_finance_reviewer_v1()or private.is_active_org_member(invoice.provider_organization_id,auth.uid())then raise exception'PROVIDER_CREDIT_NOTE_DENIED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into invoice from public.provider_invoices where id=p_invoice_id;
 if invoice.id is null or not private.provider_finance_reviewer_v1()or private.is_active_org_member(invoice.provider_organization_id,auth.uid())then raise exception'PROVIDER_CREDIT_NOTE_DENIED'using errcode='42501';end if;
 $seg$),
    ('public.open_franchise_network_invitation_v1(uuid,text)'::regprocedure, $seg$perform 1 from public.franchise_network_invitations where id=p_invitation_id for update;
 i:=private.franchise_network_recipient_v1(p_invitation_id,p_token_hash);$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 i:=private.franchise_network_recipient_v1(p_invitation_id,p_token_hash);
 $seg$),
    ('public.open_mission_dispute(uuid,text,text,text,jsonb,jsonb,text,uuid)'::regprocedure, $seg$select*into m from public.missions where id=p_mission_id for update;
 if auth.uid()is null or auth.jwt()->>'aal'is distinct from'aal2'or m.id is null or not private.has_org_role(m.client_organization_id,array['CLIENT_OWNER','CLIENT_ADMIN'])then raise exception'DISPUTE_OPEN_DENIED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into m from public.missions where id=p_mission_id;
 if auth.uid()is null or auth.jwt()->>'aal'is distinct from'aal2'or m.id is null or not private.has_org_role(m.client_organization_id,array['CLIENT_OWNER','CLIENT_ADMIN'])then raise exception'DISPUTE_OPEN_DENIED'using errcode='42501';end if;
 $seg$),
    ('public.open_provider_client_invitation_v1(uuid,text)'::regprocedure, $seg$perform 1 from public.provider_client_invitations where id=p_invitation_id for update;
 i:=private.provider_client_recipient_v1(p_invitation_id,p_token_hash);$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 i:=private.provider_client_recipient_v1(p_invitation_id,p_token_hash);
 $seg$),
    ('public.reopen_provider_quote_for_identity_review_v1(uuid,uuid,text,text,uuid)'::regprocedure, $seg$select*into q from public.quotes where id=p_quote_id for update;
 if auth.uid()is null or q.id is null or not private.has_org_role(q.provider_organization_id,array['PROVIDER_OWNER','PROVIDER_MANAGER','PROVIDER_SALES'],auth.uid())then raise exception'QUOTE_PROVIDER_SCOPE_DENIED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into q from public.quotes where id=p_quote_id;
 if auth.uid()is null or q.id is null or not private.has_org_role(q.provider_organization_id,array['PROVIDER_OWNER','PROVIDER_MANAGER','PROVIDER_SALES'],auth.uid())then raise exception'QUOTE_PROVIDER_SCOPE_DENIED'using errcode='42501';end if;
 $seg$),
    ('public.resolve_provider_billing_line_v1(uuid,boolean,text)'::regprocedure, $seg$select*into d from public.provider_billing_line_disputes_v1 where id=p_dispute_id for update;select provider_organization_id into org from public.provider_billing_periods_v1 where id=d.period_id;
 if not private.provider_finance_reviewer_v1()or d.id is null or private.is_active_org_member(org,auth.uid())or d.created_by=auth.uid()then raise exception'INDEPENDENT_FINANCE_REVIEW_REQUIRED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into d from public.provider_billing_line_disputes_v1 where id=p_dispute_id;select provider_organization_id into org from public.provider_billing_periods_v1 where id=d.period_id;
 if not private.provider_finance_reviewer_v1()or d.id is null or private.is_active_org_member(org,auth.uid())or d.created_by=auth.uid()then raise exception'INDEPENDENT_FINANCE_REVIEW_REQUIRED'using errcode='42501';end if;
 $seg$),
    ('public.retry_dsr_redacted_file_scan_v1(uuid,uuid,text)'::regprocedure, $seg$select*into u from public.dsr_redacted_file_uploads_v1 where id=p_upload_id for update;perform private.dsr_verified_file_request_v1(u.request_id,true);$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into u from public.dsr_redacted_file_uploads_v1 where id=p_upload_id;perform private.dsr_verified_file_request_v1(u.request_id,true);
 $seg$),
    ('public.revoke_admin_support_access_v1(uuid,text)'::regprocedure, $seg$select*into g from public.admin_support_access_grants where id=p_grant_id for update;
 if g.id is null or auth.jwt()->>'aal'is distinct from'aal2'or not(private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER'],auth.uid())or(g.support_user_id=auth.uid()and private.has_platform_role(array['SUPPORT_AGENT'],auth.uid())))then raise exception'SUPPORT_REVOKE_DENIED'using errcode='42501';end if;$seg$, $seg$-- caller pre-check (audit S4, plan 1.5): verify the caller before taking the row lock
 select*into g from public.admin_support_access_grants where id=p_grant_id;
 if g.id is null or auth.jwt()->>'aal'is distinct from'aal2'or not(private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER'],auth.uid())or(g.support_user_id=auth.uid()and private.has_platform_role(array['SUPPORT_AGENT'],auth.uid())))then raise exception'SUPPORT_REVOKE_DENIED'using errcode='42501';end if;
 $seg$)
  ) as t(fn, old_text, pre_text)
  loop
    def := replace(pg_get_functiondef(r.fn), E'\r', '');
    old_t := replace(r.old_text, E'\r', '');
    pre_t := replace(r.pre_text, E'\r', '');
    if position(pre_t || old_t in def) > 0 then
      continue;
    end if;
    if length(def) - length(replace(def, old_t, '')) <> length(old_t) then
      raise exception 'CALLER_PRECHECK_PATCH_TARGET_CHANGED: %', r.fn::text using errcode = 'P0001';
    end if;
    execute replace(def, old_t, pre_t || old_t);
  end loop;
end
$migration$;
commit;
