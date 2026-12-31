-- Three reads that checked the same right again on every row. The rule and the rows do not change:
-- the right is worked out once per call, then applied to the rows.
CREATE OR REPLACE FUNCTION public.franchise_governance_dashboard_snapshot(p_franchise_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
declare result jsonb;items jsonb;spec record;scoped_books uuid[];scoped_closures uuid[];scoped_schedules uuid[];
begin
 if auth.uid()is null then raise exception 'FRANCHISE_DASHBOARD_SCOPE_DENIED'using errcode='42501';end if;
 if p_franchise_id is not null and not exists(select 1 from public.franchises where id=p_franchise_id)then raise exception 'FRANCHISE_DASHBOARD_SCOPE_DENIED'using errcode='42501';end if;
 -- The books of this franchise are worked out once, not again for every closure, movement and fee.
 if p_franchise_id is not null then scoped_books:=array(select b.id from public.franchise_pnl_books b where public.franchise_finance_book_matches_scope_v1(b.id,p_franchise_id));
  scoped_closures:=array(select c.id from public.franchise_profit_closure_versions c where c.book_id=any(scoped_books));
  scoped_schedules:=array(select s.id from public.franchise_entry_fee_schedules s where s.book_id=any(scoped_books));
 end if;
 result:=jsonb_build_object('complete',true,'snapshotAt',statement_timestamp(),'balances',(select coalesce(jsonb_agg(to_jsonb(balance)),'[]'::jsonb)from public.franchise_distribution_balances()balance));
 -- The query templates are a fixed server allow-list, never caller-controlled SQL.
 for spec in select * from(values
('franchises','x.id,x.library_id,x.operator_organization_id,x.franchise_type,x.operator_code,x.territory_code,x.status,x.activation_mode,x.current_mandate_version_id,x.row_version','fs','($1 is null or x.id=$1)','x.created_at desc,x.id'),
('catalog_libraries','x.id,x.code,x.current_published_version_id','ls','($1 is null or x.id=(select library_id from public.franchises where id=$1))','x.id'),
('catalog_library_versions','x.id,x.library_id,x.name_fr,x.name_ar,x.version,x.status','lvs','($1 is null or x.library_id=(select library_id from public.franchises where id=$1))','case when x.status=''PUBLISHED'' then 0 else 1 end, x.version desc, x.id'),
('franchise_territory_versions','x.id,x.franchise_id,x.version,x.territory_code,x.name_fr,x.name_ar,x.effective_from,x.effective_until,x.content_hash','ts','($1 is null or x.franchise_id=$1)','x.version desc,x.id'),
('franchise_mandate_versions','x.id,x.franchise_id,x.territory_version_id,x.economic_rule_version_id,x.version,x.mandate_status,x.entry_fee_minor::text as entry_fee_minor,x.entry_fee_mode,x.franchisee_share_bps,x.neoxa_share_bps,x.matricia_share_bps,x.effective_from,x.effective_until,x.content_hash','ms','($1 is null or x.franchise_id=$1)','x.version desc,x.id'),
('franchise_approval_requests','x.id,x.franchise_id,x.mandate_version_id,x.request_type,x.status,x.change_reason,x.requested_at,x.decided_at,x.row_version','aps','($1 is null or x.franchise_id=$1)','x.requested_at desc,x.id'),
('franchise_approval_decisions','x.approval_request_id,x.decision,x.reason,x.mandate_content_hash,x.decided_at','decisions','($1 is null or exists(select 1 from public.franchise_approval_requests q where q.id=x.approval_request_id and q.franchise_id=$1))','x.decided_at desc,x.id'),
('franchise_invitations','x.id,x.franchise_id,x.invited_email,x.status,x.expires_at,x.row_version','ins','($1 is null or x.franchise_id=$1)','x.created_at desc,x.id'),
('franchise_finance_rule_versions','x.id,x.franchise_type,x.version,x.entry_fee_required,x.franchisee_share_bps,x.neoxa_share_bps,x.asma_matricia_share_bps,x.effective_from','rs','x.status=''ACTIVE''','x.version desc,x.id'),
('franchise_pnl_books','x.id,x.library_id,x.franchise_organization_id,x.franchise_type,x.operator_code,x.currency,x.opened_under_rule_version_id,x.status, (select binding.franchise_id from public.franchise_pnl_book_bindings_v1 binding where binding.book_id=x.id) as franchise_id, public.franchise_finance_book_binding_review_v1(x.id) as binding_review_required','bs','($1 is null or  x.id=any($2))','x.id'),
('franchise_entry_fee_schedules','x.id,x.book_id,x.mode,x.principal_minor::text as principal_minor,x.deposit_minor::text as deposit_minor,x.starts_on,x.due_on,x.execution_mode,x.execution_environment','fees','($1 is null or x.book_id=any($2))','x.id'),
('franchise_profit_closure_versions','x.id,x.book_id,x.period_start,x.period_end,x.version,x.supersedes_closure_id,x.rule_version_id,x.entry_cutoff_at,x.gross_revenue_ex_tax_minor::text as gross_revenue_ex_tax_minor,x.costs_and_refunds_minor::text as costs_and_refunds_minor,x.distributable_profit_minor::text as distributable_profit_minor,x.content_hash,x.closed_at','cs','($1 is null or x.book_id=any($2))','x.closed_at desc,x.id'),
('franchise_profit_allocations','x.id,x.closure_version_id,x.beneficiary_code,x.share_bps,x.amount_minor::text as amount_minor,x.rounding_adjustment_minor','als','($1 is null or x.closure_version_id=any($3))','x.id'),
('franchise_distribution_ledger_entries','x.id::text as id,x.book_id,x.closure_version_id,x.beneficiary_code,x.entry_type,x.amount_minor::text as amount_minor,x.reference_type,x.reference_id,x.proof_hash,x.created_at','ledgers','($1 is null or x.book_id=any($2))','x.id desc'),
('franchise_entry_fee_ledger_entries','x.id::text as id,x.schedule_id,x.entry_type,x.amount_minor::text as amount_minor,x.created_at','feeLedgers','($1 is null or x.schedule_id=any($4))','x.id desc'))as allowed(table_name,fields,key_name,scope_filter,sort_order)loop
  execute format('select coalesce(jsonb_agg(to_jsonb(page)),''[]''::jsonb) from(select %s from public.%I x where %s order by %s limit 20001)page',spec.fields,spec.table_name,spec.scope_filter,spec.sort_order)into items using p_franchise_id,scoped_books,scoped_closures,scoped_schedules;
  if jsonb_array_length(items)>20000 then raise exception 'FRANCHISE_DASHBOARD_SNAPSHOT_BUDGET_EXCEEDED'using errcode='54000';end if;
  result:=jsonb_set(result,array[spec.key_name],items);
  if octet_length(result::text)>16777216 then raise exception 'FRANCHISE_DASHBOARD_SNAPSHOT_BUDGET_EXCEEDED'using errcode='54000';end if;
 end loop;
 -- Scope balances to the same exact books as the rest of this projection.
 result:=jsonb_set(result,array['balances'],coalesce((select jsonb_agg(balance)from jsonb_array_elements(result->'balances')balance where exists(select 1 from jsonb_array_elements(result->'bs')book where book->>'id'=balance->>'book_id')),'[]'::jsonb));

 result:=jsonb_set(result,array['bookBindingReviewRequired'],to_jsonb(case when p_franchise_id is not null then public.franchise_finance_scope_has_unbound_book_v1(p_franchise_id)or exists(select 1 from jsonb_array_elements(result->'bs')book where(book->>'binding_review_required')::boolean)else exists(select 1 from jsonb_array_elements(result->'bs')book where(book->>'binding_review_required')::boolean)end));
 return result;
end$function$;

CREATE OR REPLACE FUNCTION public.client_central_calendar_items()
 RETURNS TABLE(organization_id uuid, project_id uuid, item_id uuid, source_kind text, event_type text, title_fr text, title_ar text, starts_at timestamp with time zone, ends_at timestamp with time zone, status text, occurs_on date, all_day boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
  -- The organizations the reader may see are worked out once, not again for every line of every calendar.
  -- Same rule as before: an organization role comes from a membership, a platform role opens them all.
  with allowed as materialized(
    select o.id from public.organizations o
    where (select private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','READ_ONLY_AUDITOR'],auth.uid()))
      or (o.id in(select m.organization_id from public.organization_memberships m where m.user_id=auth.uid()) and private.client_portfolio_read(o.id))
  )
  select e.organization_id,e.project_id,e.id,'CLIENT_EVENT',e.event_type,e.title_fr,e.title_ar,
    e.starts_at,e.ends_at,e.status,null::date,false
  from public.client_calendar_events e where e.organization_id in(select id from allowed)
  union all
  select t.organization_id,t.project_id,t.id,'PROJECT_TASK',t.task_type,v.title_fr,v.title_ar,
    t.due_at,null::timestamptz,t.status,null::date,false
  from public.client_project_tasks t join public.client_project_task_versions v on v.task_id=t.id and v.version=t.current_version
  where t.due_at is not null and t.organization_id in(select id from allowed)
  union all
  select m.client_organization_id,pc.project_id,ms.id,'MISSION_MILESTONE','MISSION',ms.title_fr,ms.title_ar,
    ms.due_at,null::timestamptz,ms.status,null::date,false
  from public.missions m join public.mission_milestones ms on ms.mission_id=m.id
  left join public.client_project_contracts pc on pc.contract_id=m.contract_id and pc.organization_id=m.client_organization_id
  where ms.due_at is not null and m.client_organization_id in(select id from allowed)
  union all
  select sr.client_organization_id,null::uuid,r.id,'RFQ_DEADLINE','QUOTE',
    'Date limite de remise des devis','الموعد النهائي لتقديم عروض الأسعار',r.deadline,null::timestamptz,r.status,null::date,false
  from public.rfqs r join public.service_requests sr on sr.id=r.request_id
  where r.status='OPEN' and sr.client_organization_id in(select id from allowed)
  union all
  select sr.client_organization_id,null::uuid,qv.id,'QUOTE_VALIDITY','QUOTE',
    'Expiration du devis','انتهاء صلاحية عرض السعر',qv.valid_until,null::timestamptz,qv.lifecycle_status,null::date,false
  from public.quote_versions qv join public.quotes q on q.id=qv.quote_id
  join public.rfqs r on r.id=q.rfq_id join public.service_requests sr on sr.id=r.request_id
  where q.current_version_id=qv.id and q.status not in('WITHDRAWN','EXPIRED')
    and sr.client_organization_id in(select id from allowed)
  union all
  select i.organization_id,i.project_id,i.id,'INVOICE_DUE','INVOICE',
    'Échéance de facture','موعد استحقاق الفاتورة',
    private.at_time_zone_v1(i.due_on::timestamp,'Africa/Casablanca'),null::timestamptz,i.status,i.due_on,true
  from public.client_invoice_calendar_items i where i.organization_id in(select id from allowed)
  union all
  select d.organization_id,null::uuid,d.id,'DOCUMENT_EXPIRY','DOCUMENT',
    'Expiration document '||d.document_type,'انتهاء صلاحية المستند '||d.document_type,
    private.at_time_zone_v1(d.expires_on::timestamp,'Africa/Casablanca'),null::timestamptz,d.status,d.expires_on,true
  from public.client_compliance_documents d
  where d.expires_on is not null and d.status not in('REJECTED','QUARANTINED','SUPERSEDED')
    and d.organization_id in(select id from allowed)
$function$;

-- A franchise role always comes from a membership of its operator: only those franchises are examined.
CREATE OR REPLACE FUNCTION public.list_test_accounts_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
begin
  if not (
    private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER','FINANCE_MANAGER','DISPUTE_MANAGER','LIBRARY_MANAGER','SUPPORT_AGENT','SECURITY_ADMIN','READ_ONLY_AUDITOR'])
    or exists (
      select 1 from public.franchises f
      where f.operator_organization_id in(select m.organization_id from public.organization_memberships m where m.user_id=auth.uid())
        and private.has_franchise_role(f.id, array['FRANCHISE_OWNER','FRANCHISE_MANAGER','FRANCHISE_ACCOUNTING','FRANCHISE_VIEWER','FRANCHISE_EXPERT','FRANCHISE_PROVIDER_MANAGER'], auth.uid())
    )
  ) then
    return jsonb_build_object('ids', '[]'::jsonb, 'names', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'ids', coalesce((select jsonb_agg(o.id order by o.id) from public.organizations o where o.is_test_account), '[]'::jsonb),
    'names', coalesce((
      select jsonb_agg(n.name order by n.name)
      from (
        select btrim(v.name) as name from public.organizations o cross join lateral (values (o.display_name), (o.legal_name)) v(name) where o.is_test_account
        except
        select btrim(v.name) from public.organizations o cross join lateral (values (o.display_name), (o.legal_name)) v(name) where not o.is_test_account
      ) n
    ), '[]'::jsonb)
  );
end
$function$;
