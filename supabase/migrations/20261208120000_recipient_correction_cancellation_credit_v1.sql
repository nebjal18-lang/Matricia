-- Recipient correction of a paid invoice (regression of FI-7, 20261207100000_provider_money_guards_v1).
-- The correction executor issues a full cancellation credit note on the original invoice, then moves the
-- paid amount to the replacement invoice. FI-7 refused that credit because a paid invoice has no outstanding
-- amount. The guard now admits only that cancellation credit, inside the executor's transaction.
-- Both functions stay owned by postgres; EXECUTE stays revoked from every client role.

begin;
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
  correction_request text;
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
  -- FI-7 keeps a credit note within the outstanding amount. The only exception is the cancellation credit
  -- of an approved recipient correction: its executor marks this transaction with the request id, the request
  -- must target this invoice and have no decision yet, the governed idempotency key must name it, and the
  -- credit must cancel the whole remaining net of the invoice. The paid amount then moves to the replacement invoice
  -- through provider_invoice_credit_transfers.
  correction_request := nullif(current_setting('matricia.recipient_correction_request', true), '');
  if p_subtotal_minor + tax_minor > coalesce(private.provider_invoice_outstanding_minor(invoice.id), 0)
    and not (
      correction_request is not null
      -- Same four-eyes conditions as the executor: a session that sets the
      -- setting itself still needs the legal reviewer role and cannot be the requester.
      and private.provider_billing_legal_reviewer_v1()
      and invoice.created_by is distinct from actor
      and p_idempotency_key = 'governed:recipient-correction-credit:' || correction_request
      and already_subtotal + p_subtotal_minor = invoice.subtotal_minor
      and exists (
        select 1 from public.provider_invoice_recipient_correction_requests r
        where r.id::text = correction_request and r.original_invoice_id = invoice.id
          and r.requested_by is distinct from actor
          and not exists (select 1 from public.provider_invoice_recipient_correction_decisions d where d.request_id = r.id)
      )
    ) then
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

CREATE OR REPLACE FUNCTION private.execute_provider_invoice_recipient_correction_v1(p_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
declare request public.provider_invoice_recipient_correction_requests%rowtype;i public.provider_invoices%rowtype;s public.provider_statements%rowtype;snapshot jsonb;policy jsonb;credit jsonb;net bigint;tax bigint;paid bigint;transfer bigint;new_statement uuid:=extensions.gen_random_uuid();new_invoice uuid:=extensions.gen_random_uuid();journal uuid:=extensions.gen_random_uuid();number text;hash text;receivable uuid;revenue uuid;liability uuid;response jsonb;
begin
 select*into request from public.provider_invoice_recipient_correction_requests where id=p_request_id;select*into i from public.provider_invoices where id=request.original_invoice_id for update;
 if not private.provider_billing_legal_reviewer_v1()or i.id is null then raise exception'BILLING_RECIPIENT_CORRECTION_DENIED'using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('provider-billing-send:invoice:'||i.id::text,0));
 perform pg_advisory_xact_lock(hashtextextended('provider-billing-send:statement:'||i.statement_id::text,0));
 snapshot:=private.provider_recipient_correction_source_v1(i.id);if private.canonical_request_hash(snapshot)is distinct from request.source_hash then raise exception'BILLING_RECIPIENT_CORRECTION_SOURCE_CHANGED'using errcode='PT409';end if;
 if exists(select 1 from public.provider_invoice_recipient_corrections where original_invoice_id=i.id)then raise exception'BILLING_RECIPIENT_CORRECTION_ALREADY_EXECUTED'using errcode='55000';end if;
 net:=(snapshot->>'remaining_subtotal_minor')::bigint;tax:=(snapshot->>'remaining_tax_minor')::bigint;paid:=(snapshot->>'paid_minor')::bigint;
 if net+tax<=0 then raise exception'NO_REMAINING_COMMISSION_TO_REISSUE'using errcode='55000';end if;
 policy:=private.approved_billing_policy_snapshot(i.currency,request.issued_on);if policy is null then raise exception'BILLING_POLICY_REQUIRED'using errcode='55000';end if;
 if(policy#>>'{issuer_snapshot,ice}')is distinct from(snapshot#>>'{issuer_snapshot,ice}')then raise exception'BILLING_CORRECTION_ISSUER_CHANGED_REVIEW_REQUIRED'using errcode='55000';end if;
 select e.account_id into receivable from public.financial_entries e join public.financial_accounts a on a.id=e.account_id and a.account_type='ASSET'where e.journal_id=i.journal_id and e.direction='DEBIT'and e.amount_minor=i.total_minor limit 1;
 select e.account_id into revenue from public.financial_entries e join public.financial_accounts a on a.id=e.account_id and a.account_type='REVENUE'where e.journal_id=i.journal_id and e.direction='CREDIT'and e.amount_minor=i.subtotal_minor limit 1;
 if tax>0 then select e.account_id into liability from public.financial_entries e join public.financial_accounts a on a.id=e.account_id and a.account_type='LIABILITY'where e.journal_id=i.journal_id and e.direction='CREDIT'and e.amount_minor=i.tax_minor limit 1;end if;
 if receivable is null or(net>0 and revenue is null)or(tax>0 and liability is null)then raise exception'INVALID_PROVIDER_LEDGER_ACCOUNT'using errcode='23514';end if;
 perform set_config('matricia.recipient_correction_request',request.id::text,true);
 credit:=public.issue_provider_credit_note(i.id,'AUTO',request.issued_on,net,0,'Correction du destinataire : '||request.reason,'recipient-correction-credit:'||request.id::text,request.id);
 perform set_config('matricia.recipient_correction_request','',true);
 if(credit->>'tax_minor')::bigint is distinct from tax then raise exception'BILLING_CORRECTION_SOURCE_TAX_MISMATCH'using errcode='22000';end if;
 number:=private.allocate_billing_document_number_v1((policy->>'policy_id')::uuid,'INVOICE',request.issued_on);
 select*into s from public.provider_statements where id=i.statement_id;
 hash:=private.canonical_request_hash(jsonb_build_object('correction_request_id',request.id,'original_invoice_hash',i.document_hash,'cancellation_credit_note_id',credit->>'credit_note_id','new_number',number,'recipient',snapshot->'recipient_snapshot','net',net::text,'tax',tax::text,'issued',request.issued_on,'due',request.due_on,'policy_id',policy->>'policy_id'));
 insert into public.provider_statements(id,provider_organization_id,statement_number,period_start,period_end,currency,subtotal_minor,tax_minor,total_minor,document_hash,correlation_id,created_by)values(new_statement,i.provider_organization_id,'CORR-'||number,s.period_start,s.period_end,i.currency,net,tax,net+tax,hash,request.id,auth.uid());
 insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)values(journal,i.provider_organization_id,'PROVIDER_COMMISSION_INVOICE',i.currency,'provider.billing.recipient_correction',request.id::text,request.id,request.issued_on::timestamptz,'Correction invoice '||number,auth.uid());
 insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values(i.provider_organization_id,journal,receivable,'DEBIT',net+tax,i.currency);
 if net>0 then insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values(i.provider_organization_id,journal,revenue,'CREDIT',net,i.currency);end if;
 if tax>0 then insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values(i.provider_organization_id,journal,liability,'CREDIT',tax,i.currency);end if;
 insert into public.provider_invoices(id,provider_organization_id,statement_id,invoice_number,currency,subtotal_minor,tax_minor,total_minor,issued_on,due_on,tax_rule_snapshot,document_hash,journal_id,correlation_id,created_by)values(new_invoice,i.provider_organization_id,new_statement,number,i.currency,net,tax,net+tax,request.issued_on,request.due_on,i.tax_rule_snapshot,hash,journal,request.id,auth.uid());
 insert into public.provider_invoice_recipient_corrections(id,provider_organization_id,original_invoice_id,original_statement_id,cancellation_credit_note_id,replacement_invoice_id,replacement_statement_id,prior_credit_subtotal_minor,prior_credit_tax_minor,recipient_snapshot,source_snapshot_hash,created_by)values(request.id,i.provider_organization_id,i.id,i.statement_id,(credit->>'credit_note_id')::uuid,new_invoice,new_statement,(snapshot->>'prior_credit_subtotal_minor')::bigint,(snapshot->>'prior_credit_tax_minor')::bigint,snapshot->'recipient_snapshot',request.source_hash,auth.uid());
 policy:=policy||jsonb_build_object('recipient_snapshot',snapshot->'recipient_snapshot','replacement_for_invoice_number',i.invoice_number,'cancellation_credit_number',credit->>'credit_number','recipient_correction_request_id',request.id);
 insert into public.provider_billing_source_policy_bindings(provider_organization_id,kind,source_id,source_hash,policy_id,policy_snapshot,document_number,issued_on,bound_by)values(i.provider_organization_id,'statement',new_statement,hash,(policy->>'policy_id')::uuid,policy,'CORR-'||number,request.issued_on,auth.uid()),(i.provider_organization_id,'invoice',new_invoice,hash,(policy->>'policy_id')::uuid,policy,number,request.issued_on,auth.uid());
 transfer:=case when request.transfer_paid_credit then least(paid,net+tax)else 0 end;
 if transfer>0 then insert into public.provider_invoice_credit_transfers(provider_organization_id,source_invoice_id,target_invoice_id,correction_request_id,amount_minor,approved_by)values(i.provider_organization_id,i.id,new_invoice,request.id,transfer,auth.uid());end if;
 response:=jsonb_build_object('outcome','PROVIDER_INVOICE_RECIPIENT_CORRECTED','original_invoice_id',i.id,'credit_note_id',credit->>'credit_note_id','replacement_invoice_id',new_invoice,'replacement_statement_id',new_statement,'replacement_invoice_number',number,'transferred_credit_minor',transfer::text,'retained_credit_minor',(paid-transfer)::text,'document_status','EDITION_PENDING');
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)values(i.provider_organization_id,auth.uid(),'USER','provider.billing.recipient_corrected_with_credit_and_new_invoice','provider_invoice_recipient_correction',request.id::text,request.id,response||jsonb_build_object('source_hash',request.source_hash,'reason',request.reason),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key,causation_id)values(i.provider_organization_id,'provider_statement',new_statement::text,'ProviderStatementIssuedV1',request.id,jsonb_build_object('statement_id',new_statement),'recipient-correction-statement:'||request.id::text,new_statement),(i.provider_organization_id,'provider_invoice',new_invoice::text,'ProviderInvoiceIssuedV1',request.id,jsonb_build_object('invoice_id',new_invoice),'recipient-correction-invoice:'||request.id::text,new_invoice),(i.provider_organization_id,'provider_invoice_recipient_correction',request.id::text,'ProviderInvoiceRecipientCorrectedV1',request.id,response,'recipient-correction:'||request.id::text,request.id);
 return response;
end$function$;

revoke all on function public.issue_provider_credit_note_pre_policy_v1(uuid,text,date,bigint,bigint,text,text,uuid) from public, anon, authenticated, service_role;
revoke all on function private.execute_provider_invoice_recipient_correction_v1(uuid) from public, anon, authenticated, service_role;
commit;
