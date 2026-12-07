-- Provider money guards (audit 2026-12-07, theme "argent").
-- FI-1  A commission receipt is capped on the invoice outstanding amount, which already counts bank
--       reconciliations, credit notes and earlier receipts (each receipt allocates its payment), and it
--       credits the receivable account debited at issuance. Reconciliation caps on the same amount.
-- FI-10 Receipt caps run after the idempotent replay check, so a retry returns its first response.
-- FI-7  A credit note cannot exceed the invoice outstanding amount.
-- FI-6  A milestone is accepted only when its checklist has no pending item and no dispute is open.
-- FI-12 The author of the payout journal cannot record the Core pot payout (separation of duties).

begin;
CREATE OR REPLACE FUNCTION public.record_provider_commission_receipt(p_provider_invoice_id uuid, p_payment_reference text, p_paid_on date, p_payment_method text, p_commission_amount_minor bigint, p_tax_amount_minor bigint, p_proof_hash text, p_confirmation_verified boolean, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'auth', 'extensions'
AS $function$
declare i public.provider_invoices%rowtype;org public.organizations%rowtype;h text;r jsonb;p uuid;receipt uuid;batch uuid;j uuid:=extensions.gen_random_uuid();cash_id uuid;receivable_id uuid;prior_commission bigint;prior_tax bigint;total bigint;
begin
  if coalesce(auth.role(),'')<>'service_role'or p_confirmation_verified is distinct from true then raise exception'PROVIDER_COMMISSION_RECEIPT_DENIED'using errcode='42501';end if;
  select*into i from public.provider_invoices where id=p_provider_invoice_id for update;if not found then raise exception'PROVIDER_INVOICE_NOT_FOUND'using errcode='P0002';end if;select*into org from public.organizations where id=i.provider_organization_id;
  total:=p_commission_amount_minor+p_tax_amount_minor;select coalesce(sum(commission_amount_minor),0),coalesce(sum(tax_amount_minor),0)into prior_commission,prior_tax from public.provider_commission_receipts where provider_invoice_id=i.id;
  if p_commission_amount_minor<0 or p_tax_amount_minor<0 or total<=0 or p_payment_method not in('BANK_TRANSFER','CARD','CHECK','CASH','OTHER')or p_proof_hash!~'^[0-9a-f]{64}$'or length(btrim(coalesce(p_payment_reference,'')))not between 3 and 200 then raise exception'INVALID_PROVIDER_COMMISSION_RECEIPT'using errcode='22023';end if;
  h:=private.canonical_request_hash(jsonb_build_object('invoice',i.id,'reference',p_payment_reference,'paid_on',p_paid_on,'method',p_payment_method,'commission',p_commission_amount_minor,'tax',p_tax_amount_minor,'proof',p_proof_hash,'confirmed',p_confirmation_verified));r:=private.begin_provider_billing_command(i.provider_organization_id,'v41.provider.commission_receipt',p_idempotency_key,h,org.created_by);if r is not null then return r;end if;
  -- Caps run after the replay check, so a retried receipt returns its first response.
  if prior_commission+p_commission_amount_minor>i.subtotal_minor or prior_tax+p_tax_amount_minor>i.tax_minor then raise exception'INVALID_PROVIDER_COMMISSION_RECEIPT'using errcode='22023';end if;
  -- Bank reconciliations, credit notes and earlier receipts already reduce what is owed.
  if total>coalesce(private.provider_invoice_outstanding_minor(i.id),0)then raise exception'PROVIDER_INVOICE_OVERPAID'using errcode='23514';end if;
  insert into public.financial_accounts(organization_id,code,name,account_type,currency)values(i.provider_organization_id,'MATRICIA_COMMISSION_CASH_'||btrim(i.currency::text),'Verified Matricia commission cash','ASSET',i.currency),(i.provider_organization_id,'MATRICIA_COMMISSION_RECEIVABLE_'||btrim(i.currency::text),'Matricia commission receivable','ASSET',i.currency)on conflict(organization_id,code)do nothing;
  select id into cash_id from public.financial_accounts where organization_id=i.provider_organization_id and code='MATRICIA_COMMISSION_CASH_'||btrim(i.currency::text);select id into receivable_id from public.financial_accounts where organization_id=i.provider_organization_id and code='MATRICIA_COMMISSION_RECEIVABLE_'||btrim(i.currency::text);
  select coalesce((select e.account_id from public.financial_entries e join public.financial_accounts account on account.id=e.account_id and account.account_type='ASSET' where e.journal_id=i.journal_id and e.direction='DEBIT' and e.amount_minor=i.total_minor order by e.id limit 1),receivable_id)into receivable_id;
  insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)values(j,i.provider_organization_id,'PROVIDER_COMMISSION_RECEIPT',i.currency,'v41.provider.commission_receipt',p_idempotency_key,p_correlation_id,p_paid_on::timestamptz,'Verified provider commission receipt',org.created_by);insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values(i.provider_organization_id,j,cash_id,'DEBIT',total,i.currency),(i.provider_organization_id,j,receivable_id,'CREDIT',total,i.currency);
  insert into public.provider_payments(provider_organization_id,payment_reference,paid_on,payment_method,currency,amount_minor,proof_hash,journal_id,correlation_id,recorded_by)values(i.provider_organization_id,btrim(p_payment_reference),p_paid_on,p_payment_method,i.currency,total,p_proof_hash,j,p_correlation_id,org.created_by)returning id into p;
  insert into public.provider_reconciliation_batches(provider_organization_id,payment_id,allocated_minor,correlation_id,reconciled_by)values(i.provider_organization_id,p,total,p_correlation_id,org.created_by)returning id into batch;
  insert into public.provider_payment_allocations(provider_organization_id,reconciliation_batch_id,payment_id,invoice_id,amount_minor)values(i.provider_organization_id,batch,p,i.id,total);
  insert into public.provider_commission_receipts(provider_organization_id,provider_payment_id,provider_invoice_id,commission_amount_minor,tax_amount_minor,currency,matricia_receipt_reference,correlation_id)values(i.provider_organization_id,p,i.id,p_commission_amount_minor,p_tax_amount_minor,i.currency,btrim(p_payment_reference),p_correlation_id)returning id into receipt;
  r:=jsonb_build_object('outcome','PROVIDER_COMMISSION_RECEIPT_RECORDED','provider_payment_id',p,'provider_commission_receipt_id',receipt,'provider_invoice_id',i.id,'reconciliation_batch_id',batch,'journal_id',j,'total_minor',total);
  insert into public.audit_events(organization_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)values(i.provider_organization_id,'SERVICE','provider.commission.receipt.recorded','provider_commission_receipt',receipt::text,p_correlation_id,r,repeat('0',64));insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)values(i.provider_organization_id,'provider_commission_receipt',receipt::text,'ProviderCommissionReceiptRecordedV1',p_correlation_id,r,p_idempotency_key);
  perform private.finish_provider_billing_command(i.provider_organization_id,'v41.provider.commission_receipt',p_idempotency_key,r);return r;
end$function$;
CREATE OR REPLACE FUNCTION public.issue_provider_credit_note_pre_policy_v1(p_invoice_id uuid, p_credit_number text, p_issued_on date, p_subtotal_minor bigint, p_tax_minor bigint, p_reason text, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'extensions'
AS $function$
declare
  actor uuid := auth.uid();
  invoice public.provider_invoices%rowtype;
  hashed text;
  cached jsonb;
  note uuid;
  journal uuid := extensions.gen_random_uuid();
  receivable uuid;
  revenue uuid;
  tax_account uuid;
  already bigint;
  already_subtotal numeric;
  already_tax numeric;
  source_rule uuid;
  resolved jsonb;
  tax_minor bigint;
begin
  select * into invoice from public.provider_invoices where id = p_invoice_id for update;
  if actor is null or not found or not private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','FINANCE_MANAGER'], actor) then
    raise exception 'PROVIDER_CREDIT_NOTE_DENIED' using errcode = '42501';
  end if;
  if p_subtotal_minor < 0 or p_subtotal_minor > invoice.subtotal_minor or p_issued_on < invoice.issued_on or length(btrim(p_reason)) < 10 then
    raise exception 'INVALID_CREDIT_NOTE' using errcode = '22023';
  end if;
  select coalesce(sum(n.subtotal_minor),0),coalesce(sum(n.tax_minor),0)into already_subtotal,already_tax from public.provider_credit_notes n where n.invoice_id=invoice.id;
  if already_subtotal+p_subtotal_minor>invoice.subtotal_minor then raise exception 'CREDIT_NOTE_EXCEEDS_INVOICE'using errcode='23514';end if;
  if invoice.tax_minor=0 or invoice.subtotal_minor=0 or p_subtotal_minor=0 then tax_minor:=0;
  else
    source_rule:=nullif(invoice.tax_rule_snapshot->0->>'tax_rule_version_id','')::uuid;
    if source_rule is null then raise exception'CREDIT_NOTE_SOURCE_RULE_REQUIRED'using errcode='22023';end if;
    -- Validate the original rule as of the original invoice; a later expiry does not rewrite a past tax snapshot.
    resolved:=private.resolve_morocco_tax('CREDIT_NOTE',invoice.issued_on,-p_subtotal_minor,source_rule);
    tax_minor:=floor((already_subtotal+p_subtotal_minor)*invoice.tax_minor::numeric/invoice.subtotal_minor::numeric+0.5)::bigint-already_tax::bigint;
  end if;
  if tax_minor<0 then raise exception'CREDIT_NOTE_LEGACY_TAX_REVIEW_REQUIRED'using errcode='55000';end if;
  -- p_tax_minor is retained for signature stability; the versioned engine is authoritative.
  if p_subtotal_minor + tax_minor <= 0 or tax_minor > invoice.tax_minor then
    raise exception 'INVALID_CREDIT_NOTE' using errcode = '22023';
  end if;
  already := private.provider_invoice_credited_minor(invoice.id);
  if already + p_subtotal_minor + tax_minor > invoice.total_minor then
    raise exception 'CREDIT_NOTE_EXCEEDS_INVOICE' using errcode = '23514';
  end if;
  if p_subtotal_minor + tax_minor > coalesce(private.provider_invoice_outstanding_minor(invoice.id), 0) then
    raise exception 'CREDIT_NOTE_EXCEEDS_OUTSTANDING' using errcode = '23514';
  end if;
  select e.account_id into receivable from public.financial_entries e join public.financial_accounts account on account.id=e.account_id and account.account_type='ASSET' where e.journal_id = invoice.journal_id and e.direction = 'DEBIT' and e.amount_minor = invoice.total_minor limit 1;
  select e.account_id into revenue from public.financial_entries e join public.financial_accounts account on account.id=e.account_id and account.account_type='REVENUE' where e.journal_id = invoice.journal_id and e.direction = 'CREDIT' and e.amount_minor = invoice.subtotal_minor limit 1;
  if invoice.tax_minor > 0 then
    select e.account_id into tax_account from public.financial_entries e join public.financial_accounts account on account.id=e.account_id and account.account_type='LIABILITY' where e.journal_id = invoice.journal_id and e.direction = 'CREDIT' and e.amount_minor = invoice.tax_minor limit 1;
  end if;
  if receivable is null or (p_subtotal_minor > 0 and revenue is null) or (tax_minor > 0 and tax_account is null) then
    raise exception 'INVALID_PROVIDER_LEDGER_ACCOUNT' using errcode = '23514';
  end if;
  hashed := private.canonical_request_hash(jsonb_build_object('invoice', invoice.id, 'number', p_credit_number, 'issued', p_issued_on, 'subtotal', p_subtotal_minor, 'tax', tax_minor, 'reason', btrim(p_reason)));
  cached := private.begin_provider_billing_command(invoice.provider_organization_id, 'provider.billing.credit_note.issue', p_idempotency_key, hashed, actor);
  if cached is not null then return cached; end if;
  insert into public.financial_journals(id, organization_id, journal_type, currency, idempotency_scope, idempotency_key, correlation_id, effective_at, description, created_by)
  values (journal, invoice.provider_organization_id, 'PROVIDER_CREDIT_NOTE', invoice.currency, 'provider.billing.credit_note.issue', p_idempotency_key, p_correlation_id, p_issued_on::timestamptz, 'Provider credit note '||p_credit_number, actor);
  insert into public.financial_entries(organization_id, journal_id, account_id, direction, amount_minor, currency)
  values (invoice.provider_organization_id, journal, receivable, 'CREDIT', p_subtotal_minor + tax_minor, invoice.currency);
  if p_subtotal_minor > 0 then
    insert into public.financial_entries(organization_id, journal_id, account_id, direction, amount_minor, currency)
    values (invoice.provider_organization_id, journal, revenue, 'DEBIT', p_subtotal_minor, invoice.currency);
  end if;
  if tax_minor > 0 then
    insert into public.financial_entries(organization_id, journal_id, account_id, direction, amount_minor, currency)
    values (invoice.provider_organization_id, journal, tax_account, 'DEBIT', tax_minor, invoice.currency);
  end if;
  insert into public.provider_credit_notes(provider_organization_id, invoice_id, credit_number, currency, subtotal_minor, tax_minor, total_minor, reason, issued_on, journal_id, document_hash, correlation_id, created_by)
  values (invoice.provider_organization_id, invoice.id, p_credit_number, invoice.currency, p_subtotal_minor, tax_minor, p_subtotal_minor + tax_minor, btrim(p_reason), p_issued_on, journal, hashed, p_correlation_id, actor)
  returning id into note;
  cached := jsonb_build_object('outcome', 'PROVIDER_CREDIT_NOTE_ISSUED', 'credit_note_id', note, 'invoice_id', invoice.id, 'journal_id', journal, 'subtotal_minor', p_subtotal_minor, 'tax_minor', tax_minor, 'total_minor', p_subtotal_minor + tax_minor, 'tax_rule_version_id', source_rule);
  insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
  values (invoice.provider_organization_id, actor, 'USER', 'provider.credit_note.issued', 'provider_credit_note', note::text, p_correlation_id, cached, repeat('0', 64));
  insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
  values (invoice.provider_organization_id, 'provider_credit_note', note::text, 'ProviderCreditNoteIssuedV1', p_correlation_id, cached, p_idempotency_key);
  perform private.finish_provider_billing_command(invoice.provider_organization_id, 'provider.billing.credit_note.issue', p_idempotency_key, cached);
  return cached;
end$function$;
CREATE OR REPLACE FUNCTION public.decide_mission_milestone(p_milestone_id uuid, p_expected_row_version integer, p_decision text, p_reason text, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'extensions'
AS $function$
declare
  v_actor uuid := auth.uid();
  v_milestone public.mission_milestones%rowtype;
  v_mission public.missions%rowtype;
  v_hash text;
  v_response jsonb;
begin
  select * into v_milestone from public.mission_milestones where id = p_milestone_id;
  select * into v_mission from public.missions where id = v_milestone.mission_id;
  if v_actor is null or not found or not private.has_org_role(v_mission.client_organization_id, array['CLIENT_OWNER','CLIENT_ADMIN'], v_actor) then
    raise exception 'MILESTONE_DECIDE_DENIED' using errcode = '42501';
  end if;
  if p_decision not in ('ACCEPTED','REJECTED') or length(btrim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'INVALID_MILESTONE_TRANSITION' using errcode = '55000'; end if;
  v_hash := private.canonical_request_hash(jsonb_build_object('operation','mission.milestone.decide.v1','milestone_id',p_milestone_id,'expected_row_version',p_expected_row_version,'decision',p_decision,'reason',btrim(p_reason)));
  v_response := private.begin_contract_command(v_mission.client_organization_id, 'mission.milestone.decide.' || p_milestone_id::text, p_idempotency_key, v_hash, v_actor);
  if v_response is not null then return v_response; end if;
  if v_milestone.status <> 'SUBMITTED' or v_milestone.row_version <> p_expected_row_version then raise exception 'INVALID_MILESTONE_TRANSITION' using errcode = '55000'; end if;
  if p_decision='ACCEPTED' and (
    not exists(select 1 from public.deliverables d where d.milestone_id=p_milestone_id)
    or exists(select 1 from public.deliverables d where d.milestone_id=p_milestone_id and (
      d.status<>'ACCEPTED' or (d.proof_required and (
        not exists(select 1 from public.delivery_versions v join public.delivery_proofs p on p.delivery_version_id=v.id where v.deliverable_id=d.id and v.version=d.current_version)
        or exists(select 1 from public.delivery_versions v join public.delivery_proofs p on p.delivery_version_id=v.id where v.deliverable_id=d.id and v.version=d.current_version and p.scan_status<>'CLEAN')
      ))
    ))
  ) then raise exception 'MILESTONE_DELIVERABLES_NOT_ACCEPTED' using errcode='55000'; end if;
  update public.mission_milestones
  set status = p_decision, decided_at = clock_timestamp(), row_version = row_version + 1
  where id = p_milestone_id and row_version = p_expected_row_version;
  if not found then raise exception 'INVALID_MILESTONE_TRANSITION' using errcode = '55000'; end if;
  -- Checked after the update so the signed-scope reconciliation guard keeps precedence; any raise rolls back.
  if p_decision='ACCEPTED' and exists(select 1 from public.mission_checklist_items item where item.milestone_id=p_milestone_id and item.status='PENDING') then
    raise exception 'MILESTONE_CHECKLIST_INCOMPLETE' using errcode='55000'; end if;
  if p_decision='ACCEPTED' and exists(select 1 from public.dispute_cases dispute where dispute.mission_id=v_mission.id and dispute.status not in('DECIDED','CLOSED')) then
    raise exception 'MILESTONE_DISPUTE_OPEN' using errcode='55000'; end if;
  v_response := jsonb_build_object('outcome',case when p_decision='ACCEPTED' then 'MILESTONE_ACCEPTED' else 'MILESTONE_REJECTED' end,'mission_id',v_mission.id,'milestone_id',p_milestone_id,'row_version',p_expected_row_version + 1);
  insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(v_mission.client_organization_id,v_actor,'USER','mission.milestone.decided','mission_milestone',p_milestone_id::text,p_correlation_id,jsonb_build_object('decision',p_decision,'reason',btrim(p_reason)),repeat('0',64));
  insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
  values(v_mission.client_organization_id,'mission',v_mission.id::text,case when p_decision='ACCEPTED' then 'MissionMilestoneAcceptedV1' else 'MissionMilestoneRejectedV1' end,p_correlation_id,v_response,p_idempotency_key);
  perform private.finish_contract_command(v_mission.client_organization_id, 'mission.milestone.decide.' || p_milestone_id::text, p_idempotency_key, v_response);
  return v_response;
end
$function$;
CREATE OR REPLACE FUNCTION public.record_platform_core_pot_payout(p_book_id uuid, p_beneficiary_code text, p_amount_minor bigint, p_financial_journal_id uuid, p_reference text, p_proof_hash text, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'extensions'
AS $function$
declare a uuid:=auth.uid();b public.platform_core_pot_books%rowtype;j public.financial_journals%rowtype;bal bigint;h text;r jsonb;e bigint;
begin
 select * into b from public.platform_core_pot_books where id=p_book_id;
 select * into j from public.financial_journals where id=p_financial_journal_id;
 if a is null or b.id is null or not private.has_platform_role(array['SUPER_ADMIN','FINANCE_MANAGER'],a)or (auth.jwt()->>'aal')is distinct from 'aal2'then
  raise exception 'PLATFORM_CORE_POT_PAYOUT_DENIED'using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('platform-core-integrity-v1',0));
 h:=private.canonical_request_hash(jsonb_build_object(
  'book',b.id,'beneficiary',p_beneficiary_code,'amount',p_amount_minor,'journal',j.id,'reference',p_reference,'proof_hash',p_proof_hash
 ));
 r:=private.begin_contract_command(b.audit_organization_id,'platform.core_pot.payout.'||b.id::text,p_idempotency_key,h,a);
 if r is not null then return r;end if;
 perform private.assert_core_sources_v1(b.id,true);
 if p_beneficiary_code not in('NEOXA_JALIL','ASMA_MATRICIA')or p_amount_minor<=0
  or j.id is null or j.organization_id<>b.audit_organization_id or j.currency<>b.currency or j.status<>'POSTED'
  or length(btrim(coalesce(p_reference,'')))<3 or p_proof_hash!~'^[0-9a-f]{64}$'
 then raise exception 'INVALID_PLATFORM_CORE_POT_PAYOUT'using errcode='22023';end if;
 if j.created_by=a then raise exception 'PLATFORM_CORE_INDEPENDENT_REVIEW_REQUIRED'using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(b.id::text||':core-pot:'||p_beneficiary_code,0));
 select coalesce(sum(amount_minor),0)into bal from public.platform_core_pot_distribution_ledger_entries
  where book_id=b.id and beneficiary_code=p_beneficiary_code;
 if bal<p_amount_minor then raise exception 'INSUFFICIENT_PLATFORM_CORE_POT_BALANCE'using errcode='23514';end if;
 insert into public.platform_core_pot_distribution_ledger_entries(
  book_id,beneficiary_code,entry_type,amount_minor,currency,financial_journal_id,reference_type,reference_id,proof_hash,correlation_id,created_by
 )values(b.id,p_beneficiary_code,'PAYOUT',-p_amount_minor,b.currency,j.id,'PAYOUT',p_reference,p_proof_hash,p_correlation_id,a)
 returning id into e;
 r:=jsonb_build_object('outcome','PLATFORM_CORE_POT_PAYOUT_RECORDED','ledger_entry_id',e,'remaining_balance_minor',bal-p_amount_minor);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(b.audit_organization_id,a,'USER','platform.core_pot.payout.recorded','platform_core_pot_distribution_entry',e::text,p_correlation_id,jsonb_build_object('beneficiary_code',p_beneficiary_code,'amount_minor',p_amount_minor),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values(b.audit_organization_id,'platform_core_pot_book',b.id::text,'PlatformCorePotPayoutRecordedV1',p_correlation_id,r,p_idempotency_key);
 perform private.finish_contract_command(b.audit_organization_id,'platform.core_pot.payout.'||b.id::text,p_idempotency_key,r);
 return r;
end$function$;
commit;
