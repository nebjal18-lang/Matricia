begin;

set local search_path = public, extensions;
select plan(19);

-- Instant vers heure civile.
select is(private.at_time_zone_v1(timestamptz '2026-08-15 12:00+00', 'Africa/Casablanca'), timestamp '2026-08-15 13:00', 'avant la bascule, le Maroc est à GMT+1');
select is(private.at_time_zone_v1(timestamptz '2026-02-20 12:00+00', 'Africa/Casablanca'), timestamp '2026-02-20 12:00', 'le Ramadan 2026 reste à GMT');
select is(private.at_time_zone_v1(timestamptz '2026-09-20 00:59:59+00', 'Africa/Casablanca'), timestamp '2026-09-20 01:59:59', 'dernière seconde à GMT+1');
select is(private.at_time_zone_v1(timestamptz '2026-09-20 01:00+00', 'Africa/Casablanca'), timestamp '2026-09-20 01:00', 'bascule à GMT');
select is(private.at_time_zone_v1(timestamptz '2026-12-15 12:00+00', 'Africa/Casablanca'), timestamp '2026-12-15 12:00', 'après la bascule, midi UTC est midi au Maroc');
select is(private.at_time_zone_v1(timestamptz '2027-06-15 12:00+00', 'Africa/Casablanca'), timestamp '2027-06-15 12:00', 'le GMT reste permanent les années suivantes');

-- Heure civile vers instant.
select is(private.at_time_zone_v1(timestamp '2026-09-18 00:00', 'Africa/Casablanca'), timestamptz '2026-09-17 23:00+00', 'minuit marocain avant la bascule');
select is(private.at_time_zone_v1(timestamp '2026-09-21 00:00', 'Africa/Casablanca'), timestamptz '2026-09-21 00:00+00', 'minuit marocain après la bascule');
select is(private.at_time_zone_v1(timestamp '2027-01-01 00:00', 'Africa/Casablanca'), timestamptz '2027-01-01 00:00+00', 'début d''exercice sans heure d''avance');

-- Les autres fuseaux et le fuseau de session ne changent rien.
select is(private.at_time_zone_v1(timestamptz '2026-12-15 12:00+00', 'Europe/Paris'), timestamp '2026-12-15 13:00', 'un autre fuseau garde la règle du serveur');
set local timezone = 'Pacific/Kiritimati';
select is(private.at_time_zone_v1(timestamptz '2026-12-15 12:00+00', 'Africa/Casablanca'), timestamp '2026-12-15 12:00', 'résultat indépendant du fuseau de session');
set local timezone = 'UTC';

-- Consommateurs réels : jour civil, mois de clôture, échéance ouvrée.
select is(private.provider_finance_civil_date_v1('2026-08-31 23:30+00'), date '2026-09-01', 'en août, 23:30 UTC est déjà le lendemain');
select is(private.provider_finance_civil_date_v1('2026-11-30 23:30+00'), date '2026-11-30', 'fin novembre, 23:30 UTC reste dans le mois clos');
select is(private.provider_finance_civil_date_v1('2026-12-31 23:30+00'), date '2026-12-31', 'fin d''année, 23:30 UTC reste dans l''exercice');
select is(
  private.dispute_business_deadline_v1(
    '2026-12-18 23:30+00', 1,
    '{"business_calendar":{"version":"TEST452","time_zone":"Africa/Casablanca","working_iso_days":[1,2,3,4,5],"holidays":[]}}'),
  timestamptz '2026-12-21 23:30+00',
  'un vendredi 23:30 au Maroc donne le lundi suivant, pas le dimanche soir');
select ok(
  private.is_valid_typed_question_answer('TIME', false, '[]', '{}', '{}', null,
    '{"kind":"LOCAL_TIME","localDate":"2027-03-14","localTime":"02:30","timeZone":"Africa/Casablanca","dstPolicy":"REJECT"}'),
  'aucune heure n''est refusée pour un changement d''heure qui n''existe plus');

-- Aucune définition ne doit revenir à la table des fuseaux du serveur.
select is_empty(
  $query$select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.proname <> 'at_time_zone_v1'
      and (p.prosrc ~* 'at\s+time\s+zone(?!\s*''UTC'')' or p.prosrc ~* '\mtimezone\s*\(')$query$,
  'toute conversion de fuseau des fonctions passe par la conversion unique');
select is_empty(
  $query$select schemaname || '.' || viewname from pg_views
    where schemaname in ('public', 'private') and definition ~* 'at time zone ''Africa/Casablanca'''$query$,
  'aucune vue ne convertit directement avec le fuseau marocain du serveur');
select ok(has_function_privilege('authenticated', 'private.at_time_zone_v1(timestamptz,text)', 'EXECUTE')
    and not has_function_privilege('anon', 'private.at_time_zone_v1(timestamptz,text)', 'EXECUTE'),
  'un membre connecté peut lire la vue des soldes, un anonyme ne peut pas exécuter la conversion');

select * from finish();
rollback;
