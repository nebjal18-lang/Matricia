-- Clôture mensuelle des sous-traitants (plan de correction globale 2.6 et 2.7).
-- 2.6  Chaque période non clôturée s'exécute dans sa propre sous-transaction : une période en
--      erreur est consignée dans provider_billing_exceptions_v1 (période et identifiant de la
--      période concernés) sans annuler les autres périodes du même sous-traitant.
-- 2.7  La fonction est redéfinie en une seule définition complète (une instruction par ligne) au
--      lieu de remplacements de texte successifs. Hors l'isolation par période, le corps est
--      identique à la définition précédente ; les droits d'exécution existants sont conservés.
begin;
CREATE OR REPLACE FUNCTION public.run_provider_billing_scheduler_v1(p_limit integer DEFAULT 100)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  declare today date:=(clock_timestamp()at time zone'Africa/Casablanca')::date;
  ending date:=date_trunc('month',clock_timestamp()at time zone'Africa/Casablanca')::date-1;
  cfg public.provider_closing_policies_v1%rowtype;
  period public.provider_billing_periods_v1%rowtype;
  e record;
  g record;
  recipient record;
  policy jsonb;
  parties jsonb;
  sid uuid;
  iid uuid;
  jid uuid;
  number text;
  sub bigint;
  tax bigint;
  h text;
  r jsonb;
  processed integer:=0;
  corr uuid:=extensions.gen_random_uuid();
  outputs jsonb;
  taxes jsonb;
  begin
  if auth.role()is distinct from'service_role'then raise exception'PROVIDER_BILLING_SCHEDULER_DENIED'using errcode='42501';
  end if;
  if p_limit is null or p_limit not between 1 and 500 then raise exception'INVALID_SCHEDULER_PAGE'using errcode='22023';
  end if;
  if not pg_try_advisory_xact_lock(hashtextextended('provider-monthly-closing',0))then return jsonb_build_object('outcome','PROVIDER_BILLING_BUSY','processed',0);
  end if;
  perform private.ingest_provider_dispute_payables_v1(p_limit);
  for cfg in select p.*from public.provider_closing_policies_v1 p join public.provider_closing_policy_decisions_v1 d on d.policy_id=p.id and d.approved where p.effective_from<=today and not exists(select 1 from public.provider_closing_policies_v1 newer join public.provider_closing_policy_decisions_v1 nd on nd.policy_id=newer.id and nd.approved where newer.provider_organization_id=p.provider_organization_id and newer.currency=p.currency and newer.effective_from<=today and(newer.effective_from,newer.created_at,newer.id)>(p.effective_from,p.created_at,p.id))and(not exists(select 1 from public.provider_billing_periods_v1 bp where bp.provider_organization_id=p.provider_organization_id and bp.currency=p.currency and bp.period_end=ending)or exists(select 1 from public.provider_billing_periods_v1 bp where bp.provider_organization_id=p.provider_organization_id and bp.currency=p.currency and bp.dispute_until<=clock_timestamp()and not exists(select 1 from public.provider_billing_period_completions_v1 c where c.period_id=bp.id)))order by coalesce((select a.last_attempt_at from private.provider_billing_execution_attempts_v1 a where a.provider_organization_id=p.provider_organization_id and a.currency=p.currency),'-infinity'::timestamptz),p.provider_organization_id,p.currency limit p_limit loop
  insert into private.provider_billing_execution_attempts_v1(provider_organization_id,currency,last_attempt_at,attempt_count)values(cfg.provider_organization_id,cfg.currency,clock_timestamp(),1)on conflict(provider_organization_id,currency)do update set last_attempt_at=excluded.last_attempt_at,attempt_count=private.provider_billing_execution_attempts_v1.attempt_count+1;
  begin
  select*into period from public.provider_billing_periods_v1 where provider_organization_id=cfg.provider_organization_id and currency=cfg.currency and period_end=ending;
  if period.id is null then
  insert into public.provider_billing_periods_v1(policy_id,provider_organization_id,currency,period_end,dispute_until)values(cfg.id,cfg.provider_organization_id,cfg.currency,ending,clock_timestamp()+make_interval(days=>cfg.dispute_days))returning*into period;
  for e in select ev.*from public.provider_payable_events ev where ev.provider_organization_id=cfg.provider_organization_id and ev.currency=cfg.currency and ev.occurred_on<=ending and not exists(select 1 from public.provider_statement_lines l where l.payable_event_id=ev.id)order by ev.occurred_on,ev.id loop
  if not exists(select 1 from public.provider_financial_declaration_decisions_v1 dd where dd.decision='APPROVED'and dd.response->>'payable_event_id'=e.id::text)and not exists(select 1 from public.provider_payable_admissions_v1 a where a.payable_event_id=e.id)and not exists(select 1 from public.provider_dispute_payable_sources_v1 source where source.payable_event_id=e.id)then insert into public.provider_billing_exceptions_v1(provider_organization_id,period_end,source_id,reason_code)values(cfg.provider_organization_id,ending,e.id,'INDEPENDENT_RECEIPT_REVIEW_REQUIRED')on conflict do nothing;
  continue;
  end if;
  if private.provider_contract_recipient_snapshot_v1(e.contract_version_id)is null then insert into public.provider_billing_exceptions_v1(provider_organization_id,period_end,source_id,reason_code)values(cfg.provider_organization_id,ending,e.id,'CONTRACT_RECIPIENT_REVIEW_REQUIRED')on conflict do nothing;
  continue;
  end if;
  if not exists(select 1 from public.tax_rule_versions t where t.id=e.tax_rule_version_id and t.professional_validation_status='VALIDATED')then insert into public.provider_billing_exceptions_v1(provider_organization_id,period_end,source_id,reason_code)values(cfg.provider_organization_id,ending,e.id,'VALIDATED_TAX_RULE_REQUIRED')on conflict do nothing;
  continue;
  end if;
  insert into public.provider_pre_statement_lines_v1(period_id,payable_event_id,source_snapshot)values(period.id,e.id,to_jsonb(e)||jsonb_build_object('gross_amount_minor',e.gross_amount_minor::text,'commission_amount_minor',e.commission_amount_minor::text,'tax_amount_minor',e.tax_amount_minor::text,'total_due_minor',e.total_due_minor::text));
  end loop;
  for recipient in select distinct m.user_id,case when u.raw_user_meta_data->>'locale'like'ar%'then'ar-MA'else'fr-MA'end locale from public.organization_memberships m join public.organization_member_roles mr on mr.membership_id=m.id and mr.revoked_at is null and mr.role_code in('PROVIDER_OWNER','PROVIDER_ACCOUNTING')join auth.users u on u.id=m.user_id where m.organization_id=cfg.provider_organization_id and m.status='ACTIVE'loop
  perform public.enqueue_notification(recipient.user_id,cfg.provider_organization_id,'PROVIDER_PRE_STATEMENT','ProviderPreStatementReadyV1',recipient.locale,jsonb_build_object('organization_id',cfg.provider_organization_id,'period_end',ending,'dispute_until',period.dispute_until::text),'provider-pre-statement:'||period.id::text||':'||recipient.user_id::text,'provider_billing_period',period.id::text,corr);
  end loop;
  end if;
-- Resume every older unfinished period too, using its frozen execution policy.
  for period in select bp.*from public.provider_billing_periods_v1 bp where bp.provider_organization_id=cfg.provider_organization_id and bp.currency=cfg.currency and bp.dispute_until<=clock_timestamp()and not exists(select 1 from public.provider_billing_period_completions_v1 c where c.period_id=bp.id)order by bp.period_end for update loop
  begin outputs:='[]';
  select*into cfg from public.provider_closing_policies_v1 where id=period.policy_id;
  policy:=private.approved_billing_policy_snapshot(cfg.currency,today);
  if policy is null then raise exception'BILLING_POLICY_REQUIRED'using errcode='55000';
  end if;
  for g in select private.provider_contract_recipient_snapshot_v1(ev.contract_version_id)recipient,array_agg(ev.id order by ev.id)ids,min(ev.occurred_on)first_day,sum(ev.commission_amount_minor)::bigint subtotal,sum(ev.tax_amount_minor)::bigint tax from public.provider_pre_statement_lines_v1 pl join public.provider_payable_events ev on ev.id=pl.payable_event_id where pl.period_id=period.id and not exists(select 1 from public.provider_dispute_payable_sources_v1 economic_source where economic_source.payable_event_id=ev.id and not private.provider_dispute_consequence_economic_authorized_v1(economic_source.consequence_id))and not exists(select 1 from public.provider_dispute_payable_sources_v1 source join public.dispute_financial_consequences rev on rev.reverses_consequence_id=source.consequence_id and rev.direction='REVERSAL'where source.payable_event_id=ev.id)and not exists(select 1 from public.provider_statement_lines l where l.payable_event_id=ev.id)and not exists(select 1 from public.provider_billing_line_disputes_v1 d left join public.provider_billing_dispute_resolutions_v1 dr on dr.dispute_id=d.id where d.payable_event_id=ev.id and coalesce(dr.release_line,false)=false)group by private.provider_contract_recipient_snapshot_v1(ev.contract_version_id)loop
  if g.recipient is null then raise exception'CONTRACT_RECIPIENT_REVIEW_REQUIRED'using errcode='55000';
  end if;
  sid:=extensions.gen_random_uuid();
  iid:=extensions.gen_random_uuid();
  jid:=extensions.gen_random_uuid();
  number:=private.allocate_billing_document_number_v1((policy->>'policy_id')::uuid,'INVOICE',today);
  h:=private.canonical_request_hash(jsonb_build_object('period',period.id,'events',g.ids,'recipient',g.recipient));
  insert into public.provider_statements(id,provider_organization_id,statement_number,period_start,period_end,currency,subtotal_minor,tax_minor,total_minor,document_hash,correlation_id,created_by)values(sid,cfg.provider_organization_id,'ST-'||number,g.first_day,period.period_end,cfg.currency,g.subtotal,g.tax,g.subtotal+g.tax,h,corr,cfg.created_by);
  insert into public.provider_statement_lines(provider_organization_id,statement_id,payable_event_id,subtotal_minor,tax_minor,total_minor)select cfg.provider_organization_id,sid,ev.id,ev.commission_amount_minor,ev.tax_amount_minor,ev.total_due_minor from public.provider_payable_events ev where ev.id=any(g.ids);
  insert into public.provider_billing_source_policy_bindings(provider_organization_id,kind,source_id,source_hash,policy_id,policy_snapshot,document_number,issued_on,bound_by)values(cfg.provider_organization_id,'statement',sid,h,(policy->>'policy_id')::uuid,policy||jsonb_build_object('recipient_snapshot',g.recipient),'ST-'||number,today,cfg.created_by);
  insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)values(jid,cfg.provider_organization_id,'PROVIDER_COMMISSION_INVOICE',cfg.currency,'provider.monthly.close',sid::text,corr,today::timestamptz,'Automated approved monthly commission invoice',cfg.created_by);
  insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values(cfg.provider_organization_id,jid,cfg.receivable_account_id,'DEBIT',g.subtotal+g.tax,cfg.currency),(cfg.provider_organization_id,jid,cfg.revenue_account_id,'CREDIT',g.subtotal,cfg.currency);
  if g.tax>0 then insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values(cfg.provider_organization_id,jid,cfg.tax_account_id,'CREDIT',g.tax,cfg.currency);
  end if;
  select coalesce(jsonb_agg(distinct jsonb_build_object('tax_rule_version_id',ev.tax_rule_version_id,'rate_basis_points',ev.tax_rate_basis_points)),'[]')into taxes from public.provider_payable_events ev where ev.id=any(g.ids);
  insert into public.provider_invoices(id,provider_organization_id,statement_id,invoice_number,currency,subtotal_minor,tax_minor,total_minor,issued_on,due_on,tax_rule_snapshot,document_hash,journal_id,correlation_id,created_by)values(iid,cfg.provider_organization_id,sid,number,cfg.currency,g.subtotal,g.tax,g.subtotal+g.tax,today,today+cfg.due_days,taxes,h,jid,corr,cfg.created_by);
  insert into public.provider_billing_source_policy_bindings(provider_organization_id,kind,source_id,source_hash,policy_id,policy_snapshot,document_number,issued_on,bound_by)values(cfg.provider_organization_id,'invoice',iid,h,(policy->>'policy_id')::uuid,policy||jsonb_build_object('recipient_snapshot',g.recipient),number,today,cfg.created_by);
  insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)values(cfg.provider_organization_id,'provider_statement',sid::text,'ProviderStatementIssuedV1',corr,jsonb_build_object('statement_id',sid),'monthly-statement:'||sid::text),(cfg.provider_organization_id,'provider_invoice',iid::text,'ProviderInvoiceIssuedV1',corr,jsonb_build_object('invoice_id',iid),'monthly-invoice:'||iid::text);
  outputs:=outputs||jsonb_build_array(jsonb_build_object('statement_id',sid,'invoice_id',iid,'number',number));
  end loop;
  insert into public.provider_billing_period_completions_v1(period_id,result)values(period.id,jsonb_build_object('documents',outputs));
  insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)values(cfg.provider_organization_id,null,'SERVICE','provider.billing.period.closed','provider_billing_period',period.id::text,corr,jsonb_build_object('documents',outputs,'policy_id',cfg.id),repeat('0',64));
  exception when others then insert into public.provider_billing_exceptions_v1(provider_organization_id,period_end,source_id,reason_code)values(period.provider_organization_id,period.period_end,period.id,case when sqlerrm in('BILLING_POLICY_REQUIRED','CONTRACT_RECIPIENT_REVIEW_REQUIRED')then sqlerrm else'BILLING_EXECUTION_FAILED_'||sqlstate end)on conflict do nothing;
  end;
  end loop;
  processed:=processed+1;
  exception when others then
  insert into public.provider_billing_exceptions_v1(provider_organization_id,period_end,source_id,reason_code)values(cfg.provider_organization_id,ending,cfg.id,case when sqlerrm in('BILLING_POLICY_REQUIRED','CONTRACT_RECIPIENT_REVIEW_REQUIRED')then sqlerrm else'BILLING_EXECUTION_FAILED_'||sqlstate end)on conflict do nothing;
  end;
  end loop;
  return jsonb_build_object('outcome','PROVIDER_BILLING_SCHEDULER_COMPLETED','processed',processed,'period_end',ending);
  end
$function$;
commit;
