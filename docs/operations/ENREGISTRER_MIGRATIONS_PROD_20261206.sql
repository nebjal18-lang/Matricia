-- Enregistrement du registre de migrations (prod). Objets déjà présents : seule la trace manque.
-- À exécuter UNIQUEMENT par l'opérateur, après relecture. Ne rejoue aucun DDL.
-- Vérification préalable (lecture seule) : les objets doivent exister, sinon ne pas exécuter.

begin;

do $$
begin
  if to_regclass('public.prediagnostic_rule_versions') is null
     or to_regclass('public.prediagnostic_rule_decisions') is null
     or to_regproc('public.get_prediagnostic_rules_v1') is null
     or to_regproc('public.save_prediagnostic_intake_v3') is null then
    raise exception 'PREREQUIS_ABSENT: objets prédiagnostic manquants, registre non modifié';
  end if;
end
$$;

insert into supabase_migrations.schema_migrations (version, name, statements)
values
  ('20261206190000', 'prediagnostic_rules_v1', null),
  ('20261206200000', 'prediagnostic_intake_v3', null)
on conflict (version) do nothing;

select version, name from supabase_migrations.schema_migrations
where version in ('20261206190000', '20261206200000') order by version;

commit;
