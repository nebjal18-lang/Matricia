-- Le Maroc est à l'heure GMT en permanence depuis le 2026-09-20 01:00 UTC (IANA tzdata 2026e).
-- Un serveur PostgreSQL dont la table des fuseaux est plus ancienne continue d'ajouter une heure :
-- jours civils, mois de clôture et échéances se décalent. La conversion passe désormais par une
-- fonction unique, juste quelle que soit la table du serveur. Avant la bascule, elle délègue au
-- serveur ; les autres fuseaux ne changent pas. Aucune donnée déjà enregistrée n'est modifiée.
begin;

create function private.at_time_zone_v1(p_instant timestamptz, p_zone text) returns timestamp
language sql immutable parallel safe
as $$
  select case
    when p_zone = 'Africa/Casablanca' and p_instant >= timestamptz '2026-09-20 01:00:00+00'
      then p_instant at time zone 'UTC'
    else p_instant at time zone p_zone
  end
$$;

create function private.at_time_zone_v1(p_local timestamp, p_zone text) returns timestamptz
language sql immutable parallel safe
as $$
  select case
    when p_zone = 'Africa/Casablanca' and p_local >= timestamp '2026-09-20 02:00:00'
      then p_local at time zone 'UTC'
    else p_local at time zone p_zone
  end
$$;

comment on function private.at_time_zone_v1(timestamptz, text) is
  'Équivalent de AT TIME ZONE, avec le Maroc à GMT depuis le 2026-09-20. À utiliser à la place pour tout fuseau marocain.';
comment on function private.at_time_zone_v1(timestamp, text) is
  'Sens inverse : heure civile vers instant, avec le Maroc à GMT depuis le 2026-09-20.';

-- La vue provider_invoice_balances est en security_invoker : son lecteur doit pouvoir exécuter la conversion.
revoke all on function private.at_time_zone_v1(timestamptz, text) from public, anon;
revoke all on function private.at_time_zone_v1(timestamp, text) from public, anon;
grant execute on function private.at_time_zone_v1(timestamptz, text) to authenticated, service_role;
grant execute on function private.at_time_zone_v1(timestamp, text) to authenticated, service_role;

-- Réécriture des définitions en vigueur. Une source différente de celle attendue arrête la migration.
do $patch$
declare
  item record;
  target text := null;
  src text;
begin
  for item in
    select * from (values
    ($q$private.assert_credit_expense_recovery_scope_v1(text,uuid,uuid)$q$, 1, $q$fact.consumed_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(fact.consumed_at,'Africa/Casablanca')$q$),
    ($q$private.assert_credit_expense_recovery_scope_v1(text,uuid,uuid)$q$, 2, $q$j.effective_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(j.effective_at,'Africa/Casablanca')$q$),
    ($q$private.assert_franchise_book_period_basis_v1(uuid,date,date,uuid)$q$, 1, $q$entry.effective_on::timestamp at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(entry.effective_on::timestamp,'Africa/Casablanca')$q$),
    ($q$private.assert_franchise_book_period_basis_v1(uuid,date,date,uuid)$q$, 2, $q$(p_end+1)::timestamp at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1((p_end+1)::timestamp,'Africa/Casablanca')$q$),
    ($q$private.assert_franchise_book_period_basis_v1(uuid,date,date,uuid)$q$, 3, $q$p_start::timestamp at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(p_start::timestamp,'Africa/Casablanca')$q$),
    ($q$private.assert_franchise_book_period_basis_v1(uuid,date,date,uuid)$q$, 4, $q$from_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(from_at,'Africa/Casablanca')$q$),
    ($q$private.capture_franchise_governance_signals_v1(uuid)$q$, 1, $q$(r.period_start-(r.period_end-r.period_start+1))::timestamp at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1((r.period_start-(r.period_end-r.period_start+1))::timestamp,'Africa/Casablanca')$q$),
    ($q$private.capture_franchise_governance_signals_v1(uuid)$q$, 2, $q$(r.period_end+1)::timestamp at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1((r.period_end+1)::timestamp,'Africa/Casablanca')$q$),
    ($q$private.capture_franchise_governance_signals_v1(uuid)$q$, 3, $q$r.period_start::timestamp at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(r.period_start::timestamp,'Africa/Casablanca')$q$),
    ($q$private.client_request_tax_quote_data_v1(uuid,text,character,jsonb,boolean,boolean)$q$, 1, $q$r.created_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(r.created_at,'Africa/Casablanca')$q$),
    ($q$private.collect_franchise_control_metrics_v1(uuid,date,date,integer)$q$, 1, $q$(p_end+1)::timestamp at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1((p_end+1)::timestamp,'Africa/Casablanca')$q$),
    ($q$private.collect_franchise_control_metrics_v1(uuid,date,date,integer)$q$, 2, $q$statement_timestamp()at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(statement_timestamp(),'Africa/Casablanca')$q$),
    ($q$private.collect_franchise_control_metrics_v1(uuid,date,date,integer)$q$, 3, $q$p_start::timestamp at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(p_start::timestamp,'Africa/Casablanca')$q$),
    ($q$private.credit_economic_book_route_v1(uuid,uuid,character,timestamp with time zone)$q$, 1, $q$p_consumed_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(p_consumed_at,'Africa/Casablanca')$q$),
    ($q$private.dispute_business_deadline_v1(timestamp with time zone,integer,jsonb)$q$, 1, $q$local_due at time zone(c->>'time_zone')$q$, $q$private.at_time_zone_v1(local_due,(c->>'time_zone'))$q$),
    ($q$private.dispute_business_deadline_v1(timestamp with time zone,integer,jsonb)$q$, 2, $q$p_start at time zone(c->>'time_zone')$q$, $q$private.at_time_zone_v1(p_start,(c->>'time_zone'))$q$),
    ($q$private.execute_admin_consultation_v1(uuid,uuid)$q$, 1, $q$((x.redacted_summary->>'dueAt')::date+time'23:59:59')at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(((x.redacted_summary->>'dueAt')::date+time'23:59:59'),'Africa/Casablanca')$q$),
    ($q$private.franchise_book_basis_source_v1(uuid,uuid,uuid)$q$, 1, $q$m.effective_from at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(m.effective_from,'Africa/Casablanca')$q$),
    ($q$private.franchise_followup_quiet(public.franchise_followup_preference_versions,timestamp with time zone)$q$, 1, $q$timezone(p_preference.time_zone, p_at)$q$, $q$private.at_time_zone_v1( p_at,p_preference.time_zone)$q$),
    ($q$private.freeze_subscription_box_checkout_terms_v1()$q$, 1, $q$p.created_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(p.created_at,'Africa/Casablanca')$q$),
    ($q$private.generate_franchise_control_report_v1(uuid,text,date,date)$q$, 1, $q$statement_timestamp()at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(statement_timestamp(),'Africa/Casablanca')$q$),
    ($q$private.generate_selected_quote_contract_pre_client_approval_v1(uuid,uuid,integer,uuid,uuid,text,text,uuid)$q$, 1, $q$clock_timestamp()at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$private.guard_core_entry_v1()$q$, 1, $q$j.effective_at at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(j.effective_at,'Africa/Casablanca')$q$),
    ($q$private.ingest_provider_dispute_payables_v1(integer)$q$, 1, $q$clock_timestamp()at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$private.ingest_provider_dispute_payables_v1(integer)$q$, 2, $q$x.decided_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(x.decided_at,'Africa/Casablanca')$q$),
    ($q$private.is_valid_typed_question_answer(text,boolean,jsonb,jsonb,jsonb,jsonb,jsonb)$q$, 1, $q$pg_catalog.timezone(p_value->>'timeZone',g)$q$, $q$private.at_time_zone_v1(g,p_value->>'timeZone')$q$),
    ($q$private.prepare_payment_posting_context_v1(uuid,uuid,text,uuid,character,text,text)$q$, 1, $q$clock_timestamp()at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$private.provider_finance_civil_date_v1(timestamp with time zone)$q$, 1, $q$p_instant at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(p_instant,'Africa/Casablanca')$q$),
    ($q$private.queue_franchise_control_plan_v1(uuid)$q$, 1, $q$p.due_on::timestamp at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(p.due_on::timestamp,'Africa/Casablanca')$q$),
    ($q$private.resolve_contract_dispute_economics_v1(uuid,text)$q$, 1, $q$sealed_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(sealed_at,'Africa/Casablanca')$q$),
    ($q$private.resolve_quote_service_tax_policy_v1(uuid)$q$, 1, $q$r.created_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(r.created_at,'Africa/Casablanca')$q$),
    ($q$private.resolve_service_tax_category_v1(uuid,text,character,date)$q$, 1, $q$(source->>'published_at')::timestamptz at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1((source->>'published_at')::timestamptz,'Africa/Casablanca')$q$),
    ($q$private.resolve_service_tax_category_v1(uuid,text,character,date)$q$, 2, $q$(source->>'retired_at')::timestamptz at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1((source->>'retired_at')::timestamptz,'Africa/Casablanca')$q$),
    ($q$private.run_domain_automation_base_v1(date,integer)$q$, 1, $q$row_item.desired_date::timestamp at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(row_item.desired_date::timestamp,'Africa/Casablanca')$q$),
    ($q$private.subscription_prepared_box_terms_for_preparation_v1(uuid)$q$, 1, $q$p.created_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(p.created_at,'Africa/Casablanca')$q$),
    ($q$private.subscription_upgrade_policy_ready_v1(uuid,timestamp with time zone)$q$, 1, $q$p_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(p_at,'Africa/Casablanca')$q$),
    ($q$public.adopt_legacy_provider_billing_source_policy(text,uuid,text,uuid)$q$, 1, $q$issued_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(issued_at,'Africa/Casablanca')$q$),
    ($q$public.approve_assisted_marketing_calendar_v1(uuid,integer,text,uuid)$q$, 1, $q$((cal.month_start+(slot_day-1))::date+slot_time)at time zone effective_timezone$q$, $q$private.at_time_zone_v1(((cal.month_start+(slot_day-1))::date+slot_time),effective_timezone)$q$),
    ($q$public.client_central_calendar_items()$q$, 1, $q$d.expires_on::timestamp at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(d.expires_on::timestamp,'Africa/Casablanca')$q$),
    ($q$public.client_central_calendar_items()$q$, 2, $q$i.due_on::timestamp at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(i.due_on::timestamp,'Africa/Casablanca')$q$),
    ($q$public.close_franchise_profit_period(uuid,date,date,uuid,timestamp with time zone,text,text,uuid)$q$, 1, $q$(p_period_end+1)::timestamp at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1((p_period_end+1)::timestamp,'Africa/Casablanca')$q$),
    ($q$public.close_franchise_profit_period(uuid,date,date,uuid,timestamp with time zone,text,text,uuid)$q$, 2, $q$clock_timestamp()at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$public.decide_mission_dispute(uuid,text,text,uuid[],jsonb,text,uuid)$q$, 1, $q$clock_timestamp()at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$public.decide_service_tax_category_mapping_v1(uuid,text,boolean,text,text)$q$, 1, $q$(source->>'published_at')::timestamptz at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1((source->>'published_at')::timestamptz,'Africa/Casablanca')$q$),
    ($q$public.decide_service_tax_category_mapping_v1(uuid,text,boolean,text,text)$q$, 2, $q$(source->>'retired_at')::timestamptz at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1((source->>'retired_at')::timestamptz,'Africa/Casablanca')$q$),
    ($q$public.franchise_book_opening_context_v1(uuid)$q$, 1, $q$m.effective_from at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(m.effective_from,'Africa/Casablanca')$q$),
    ($q$public.generate_due_marketing_calendars_v1(date,uuid)$q$, 1, $q$((target_month+(slot_day-1))::date+slot_time)at time zone effective_timezone$q$, $q$private.at_time_zone_v1(((target_month+(slot_day-1))::date+slot_time),effective_timezone)$q$),
    ($q$public.get_credit_economic_profit_context_v1(uuid,date,date,integer)$q$, 1, $q$j.effective_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(j.effective_at,'Africa/Casablanca')$q$),
    ($q$public.get_internal_message_attachment_drafts_v1(uuid,uuid,uuid,integer)$q$, 1, $q$d.created_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(d.created_at,'Africa/Casablanca')$q$),
    ($q$public.get_provider_billing_recipient_review_context_v1(uuid)$q$, 1, $q$clock_timestamp()at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$public.get_selected_quote_contract_context_v1(uuid)$q$, 1, $q$clock_timestamp()at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$public.ingest_platform_core_pot_sources_v1(uuid,uuid,bigint,bigint,text,text,uuid)$q$, 1, $q$j.effective_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(j.effective_at,'Africa/Casablanca')$q$),
    ($q$public.issue_client_commercial_document_v1(bigint,uuid,text,uuid)$q$, 1, $q$current_timestamp at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(current_timestamp,'Africa/Casablanca')$q$),
    ($q$public.issue_client_commercial_document_v1(bigint,uuid,text,uuid)$q$, 2, $q$pay.paid_at at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(pay.paid_at,'Africa/Casablanca')$q$),
    ($q$public.issue_provider_dispute_reversal_credit_v1(uuid,text,text)$q$, 1, $q$clock_timestamp()at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$public.issue_provider_grouped_statements_v1(uuid,text,date,date,character,text,uuid,uuid)$q$, 1, $q$clock_timestamp()at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$public.issue_provider_statement(uuid,text,date,date,character,text,uuid)$q$, 1, $q$clock_timestamp()at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$public.list_client_document_page(uuid,text,integer,boolean)$q$, 1, $q$current_timestamp at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(current_timestamp,'Africa/Casablanca')$q$),
    ($q$public.open_franchise_pnl_book_for_mandate_v1(uuid,uuid,text,text,uuid,text,uuid)$q$, 1, $q$m.effective_until at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(m.effective_until,'Africa/Casablanca')$q$),
    ($q$public.open_franchise_pnl_book_for_mandate_v1(uuid,uuid,text,text,uuid,text,uuid)$q$, 2, $q$m.effective_from at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(m.effective_from,'Africa/Casablanca')$q$),
    ($q$public.post_franchise_pnl_entry(uuid,text,text,bigint,uuid,text,text,date,text,uuid,text,uuid)$q$, 1, $q$j.effective_at at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(j.effective_at,'Africa/Casablanca')$q$),
    ($q$public.propose_franchise_control_model_v1(jsonb,integer,integer,integer,date,text,integer)$q$, 1, $q$statement_timestamp()at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(statement_timestamp(),'Africa/Casablanca')$q$),
    ($q$public.run_franchise_performance_control_v1(integer)$q$, 1, $q$statement_timestamp()at time zone 'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(statement_timestamp(),'Africa/Casablanca')$q$),
    ($q$public.run_provider_billing_reminders_v1(integer)$q$, 1, $q$clock_timestamp()at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$public.run_provider_billing_scheduler_v1(integer)$q$, 1, $q$clock_timestamp()at time zone'Africa/Casablanca'$q$, $q$private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')$q$),
    ($q$public.schedule_franchise_daily_digests(timestamp with time zone,integer)$q$, 1, $q$timezone(v.time_zone,p_now)$q$, $q$private.at_time_zone_v1(p_now,v.time_zone)$q$),
    ($q$public.schedule_franchise_daily_digests(timestamp with time zone,integer)$q$, 2, $q$timezone(c.time_zone,p_now)$q$, $q$private.at_time_zone_v1(p_now,c.time_zone)$q$)
    ) as patch(signature, position_in_function, old_text, new_text)
    order by signature, position_in_function
  loop
    if target is distinct from item.signature then
      if target is not null then execute src; end if;
      target := item.signature;
      src := pg_get_functiondef(target::regprocedure);
    end if;
    if position(item.old_text in src) = 0 then
      raise exception 'TIME_ZONE_PATCH_SOURCE_DRIFT: % [%]', target, item.old_text;
    end if;
    src := replace(src, item.old_text, item.new_text);
  end loop;
  execute src;
end
$patch$;

do $view$
declare
  needle text := '(clock_timestamp() AT TIME ZONE ''Africa/Casablanca''::text)';
  src text := pg_get_viewdef('public.provider_invoice_balances'::regclass);
begin
  if position(needle in src) = 0 then
    raise exception 'TIME_ZONE_PATCH_SOURCE_DRIFT: public.provider_invoice_balances';
  end if;
  execute 'create or replace view public.provider_invoice_balances with (security_invoker = true) as '
    || replace(src, needle, 'private.at_time_zone_v1(clock_timestamp(), ''Africa/Casablanca''::text)');
end
$view$;

notify pgrst, 'reload schema';
commit;
