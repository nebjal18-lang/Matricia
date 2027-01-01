-- A sub-contractor could not declare its first payment to Matricia, and the first Matricia invoice could not be issued:
-- both need commission accounts that no screen creates. They are now opened with the provider profile, then with the first
-- commission in another currency. Only empty accounts are created: no entry, no balance and no existing account changes.
create or replace function private.open_provider_commission_accounts_v1(p_organization_id uuid, p_currency text)
returns void language sql security definer set search_path to 'pg_catalog' as $function$
 insert into public.financial_accounts(organization_id,code,name,account_type,currency)
 select p_organization_id, 'MATRICIA_COMMISSION_'||kind||'_'||btrim(p_currency), label, account_type, btrim(p_currency)
 from (values
  ('CASH','Verified Matricia commission cash','ASSET'),
  ('RECEIVABLE','Matricia commission receivable','ASSET'),
  ('REVENUE','Matricia commission revenue','REVENUE'),
  ('TAX','Matricia commission tax','LIABILITY')) as account(kind,label,account_type)
 on conflict(organization_id,code) do nothing;
$function$;
revoke all on function private.open_provider_commission_accounts_v1(uuid,text) from public,anon,authenticated,service_role;

create or replace function private.open_provider_commission_accounts_on_write_v1()
returns trigger language plpgsql security definer set search_path to 'pg_catalog' as $function$
begin
 perform private.open_provider_commission_accounts_v1(new.provider_organization_id, case when tg_table_name='provider_payable_events' then to_jsonb(new)->>'currency' else 'MAD' end);
 return null;
end$function$;
revoke all on function private.open_provider_commission_accounts_on_write_v1() from public,anon,authenticated,service_role;

drop trigger if exists provider_commission_accounts_open on public.provider_profiles;
create trigger provider_commission_accounts_open after insert on public.provider_profiles
 for each row execute function private.open_provider_commission_accounts_on_write_v1();
drop trigger if exists provider_commission_accounts_open on public.provider_payable_events;
create trigger provider_commission_accounts_open after insert on public.provider_payable_events
 for each row execute function private.open_provider_commission_accounts_on_write_v1();

select private.open_provider_commission_accounts_v1(source.provider_organization_id, source.currency)
from (select provider_organization_id, 'MAD'::text as currency from public.provider_profiles
      union select provider_organization_id, btrim(currency::text) from public.provider_payable_events) source;
