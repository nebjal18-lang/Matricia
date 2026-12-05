-- Read-only preflight for Gold Master scenario 17.
-- Run in Supabase SQL Editor. It changes no data or schema.
-- Amounts are exact minor units in the book's currency.
with schedule_balances as (
  select
    s.id as schedule_id,
    s.book_id,
    b.franchise_type,
    b.currency,
    s.mode,
    s.principal_minor,
    s.starts_on,
    s.due_on,
    coalesce(sum(e.amount_minor), 0) as balance_minor,
    count(e.id) filter (where e.entry_type in ('PAYMENT', 'WITHHOLDING')) as settlement_entries,
    count(e.id) filter (
      where e.entry_type in ('PAYMENT', 'WITHHOLDING')
        and (e.financial_journal_id is null or e.proof_hash is null)
    ) as settlement_entries_missing_evidence
  from public.franchise_entry_fee_schedules s
  join public.franchise_pnl_books b on b.id = s.book_id
  left join public.franchise_entry_fee_ledger_entries e on e.schedule_id = s.id
  group by s.id, s.book_id, b.franchise_type, b.currency,
           s.mode, s.principal_minor, s.starts_on, s.due_on
),
counts as (
  select
    count(*) as schedules,
    count(*) filter (where mode = 'REVENUE_WITHHOLDING') as withholding_schedules,
    count(*) filter (where balance_minor > 0) as schedules_with_balance,
    count(*) filter (where balance_minor < 0) as overpaid_schedules,
    count(*) filter (where franchise_type = 'IT' and (principal_minor <> 0 or balance_minor <> 0)) as it_fee_violations,
    coalesce(sum(settlement_entries), 0) as settlement_entries,
    coalesce(sum(settlement_entries_missing_evidence), 0) as settlement_entries_missing_evidence
  from schedule_balances
)
select
  counts.*,
  coalesce((
    select jsonb_agg(to_jsonb(q) order by q.due_on, q.schedule_id)
    from (
      select schedule_id, book_id, franchise_type, currency, mode,
             principal_minor::text, balance_minor::text, due_on,
             settlement_entries_missing_evidence
      from schedule_balances
      where balance_minor <> 0 or settlement_entries_missing_evidence > 0
      order by due_on, schedule_id
      limit 50
    ) q
  ), '[]'::jsonb) as schedules_to_review
from counts;
