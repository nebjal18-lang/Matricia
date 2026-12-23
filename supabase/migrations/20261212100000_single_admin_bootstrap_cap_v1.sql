-- Single-administrator bootstrap: absolute 90-day ceiling (launch decision D-10).
-- Each activation still lasts 1 to 30 days. The first activation now opens a 90-day window:
-- no activation can be created after it, and no activation can end after it. A second
-- governor is the only way to keep approving beyond that window.
-- The enabling function is patched in place and the patch fails loudly if its target text moved.
begin;
do $migration$
declare
  def text;
  gate constant text := 'raise exception ''SINGLE_ADMIN_BOOTSTRAP_SECOND_ADMIN_EXISTS'' using errcode=''55000'';end if;';
  gate_cap constant text := ' if exists(select 1 from private.single_admin_bootstrap_v1 cap where cap.enabled_at<=clock_timestamp()-interval ''90 days''+interval ''1 hour'')then raise exception ''SINGLE_ADMIN_BOOTSTRAP_CAP_REACHED'' using errcode=''55000'';end if;';
  expiry constant text := 'values(a,btrim(p_reason),clock_timestamp()+make_interval(days=>p_days))returning * into b;';
  expiry_cap constant text := 'values(a,btrim(p_reason),least(clock_timestamp()+make_interval(days=>p_days),(select min(first_open.enabled_at) from private.single_admin_bootstrap_v1 first_open)+interval ''90 days''))returning * into b;';
begin
  def := pg_get_functiondef('public.enable_single_admin_bootstrap_v1(integer,text,text)'::regprocedure);
  if position(gate in def) = 0 or position(expiry in def) = 0 then
    raise exception 'SINGLE_ADMIN_BOOTSTRAP_CAP_PATCH_TARGET_CHANGED';
  end if;
  def := replace(def, gate, gate || gate_cap);
  def := replace(def, expiry, expiry_cap);
  execute def;
end
$migration$;
commit;
