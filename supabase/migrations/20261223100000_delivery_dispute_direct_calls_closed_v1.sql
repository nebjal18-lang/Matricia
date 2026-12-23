begin;

-- The client application only uses accept_delivery_version_v1 and open_client_contract_dispute_v1.
-- The commands behind them stayed executable by any authenticated session: a direct call skipped
-- the delivery version check, or opened a dispute without any document.
-- Both wrappers are SECURITY DEFINER and keep calling these commands as their owner.
revoke all on function public.accept_delivery(uuid,jsonb,text,uuid) from public,anon,authenticated,service_role;
revoke all on function public.open_mission_dispute(uuid,text,text,text,jsonb,jsonb,text,uuid) from public,anon,authenticated,service_role;

commit;
