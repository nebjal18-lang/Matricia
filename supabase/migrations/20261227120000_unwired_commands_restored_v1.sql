-- Commandes reliées à aucun écran qui échouaient à chaque appel (référence ambiguë). Chaque
-- réparation remplace un fragment de la définition en place : droits, propriétaire et reste du
-- corps inchangés. La migration s'arrête si le fragment attendu n'est pas présent.
--
-- record_contract_lifecycle_bundle_v41 porte le même défaut et reste volontairement non
-- réparée : un administrateur client y fixerait seul, et de façon immuable, des obligations qui
-- engagent le prestataire. Elle demande d'abord une décision sur l'accord des deux parties.
create function pg_temp.repair_broken_command_v1(p_function regprocedure, p_from text, p_to text)
returns void language plpgsql as $$
declare definition text := pg_get_functiondef(p_function);
begin
  if position(p_from in definition) = 0 then
    raise exception 'REPAIR_FRAGMENT_MISSING: % in %', p_from, p_function;
  end if;
  execute replace(definition, p_from, p_to);
end $$;

-- 1. Réception d'une commande : l'alias e reprenait le nom de la variable de boucle.
select pg_temp.repair_broken_command_v1('public.confirm_goods_service_receipt(uuid,text,text,date,text,jsonb,text,uuid)',
  $from$(e->>'purchase_order_line_id')::uuid,(e->>'quantity_milli')::bigint from jsonb_array_elements(p_lines)e;$from$,
  $to$(item->>'purchase_order_line_id')::uuid,(item->>'quantity_milli')::bigint from jsonb_array_elements(p_lines)item;$to$);

-- 2. Facture fournisseur : même alias, à trois endroits.
select pg_temp.repair_broken_command_v1('public.register_supplier_invoice_payable(uuid,text,date,date,character,uuid,text,jsonb,text,uuid)',
  $from$if exists(select 1 from jsonb_array_elements(p_lines)e where coalesce((e->>'quantity_milli')::bigint,0)<=0 or coalesce((e->>'subtotal_minor')::bigint,-1)<0 or coalesce((e->>'tax_minor')::bigint,-1)<0 or length(btrim(coalesce(e->>'description','')))<2)or exists(select 1 from jsonb_array_elements(p_lines)e group by e->>'purchase_order_line_id'having count(*)>1)then$from$,
  $to$if exists(select 1 from jsonb_array_elements(p_lines)item where coalesce((item->>'quantity_milli')::bigint,0)<=0 or coalesce((item->>'subtotal_minor')::bigint,-1)<0 or coalesce((item->>'tax_minor')::bigint,-1)<0 or length(btrim(coalesce(item->>'description','')))<2)or exists(select 1 from jsonb_array_elements(p_lines)item group by item->>'purchase_order_line_id'having count(*)>1)then$to$);
select pg_temp.repair_broken_command_v1('public.register_supplier_invoice_payable(uuid,text,date,date,character,uuid,text,jsonb,text,uuid)',
  $from$select sum((e->>'subtotal_minor')::bigint),sum((e->>'tax_minor')::bigint)into sub,tax from jsonb_array_elements(p_lines)e;$from$,
  $to$select sum((item->>'subtotal_minor')::bigint),sum((item->>'tax_minor')::bigint)into sub,tax from jsonb_array_elements(p_lines)item;$to$);
select pg_temp.repair_broken_command_v1('public.register_supplier_invoice_payable(uuid,text,date,date,character,uuid,text,jsonb,text,uuid)',
  $from$btrim(e->>'description'),(e->>'subtotal_minor')::bigint,(e->>'tax_minor')::bigint,(e->>'subtotal_minor')::bigint+(e->>'tax_minor')::bigint,p_tax_rule_version_id,nullif(e->>'expense_category_id','')::uuid,(e->>'purchase_order_line_id')::uuid,(e->>'quantity_milli')::bigint from jsonb_array_elements(p_lines)e;$from$,
  $to$btrim(item->>'description'),(item->>'subtotal_minor')::bigint,(item->>'tax_minor')::bigint,(item->>'subtotal_minor')::bigint+(item->>'tax_minor')::bigint,p_tax_rule_version_id,nullif(item->>'expense_category_id','')::uuid,(item->>'purchase_order_line_id')::uuid,(item->>'quantity_milli')::bigint from jsonb_array_elements(p_lines)item;$to$);

-- 3. Nouvelle version de la règle de la caisse : la variable id masquait la colonne id. La
-- variable est renommée partout en une seule fois : PL/pgSQL refuse un état intermédiaire.
do $repair$
declare
  target regprocedure := 'public.create_platform_core_pot_rule(uuid,integer,integer,jsonb,date,date,text,text,uuid)';
  definition text := pg_get_functiondef(target);
  step record;
begin
  for step in select * from (values
    ($from$h text;r jsonb;id uuid;$from$, $to$h text;r jsonb;rule_id uuid;$to$),
    ($from$returning id into id;$from$, $to$returning platform_core_pot_rule_versions.id into rule_id;$to$),
    ($from$'rule_version_id',id,$from$, $to$'rule_version_id',rule_id,$to$),
    ($from$'platform_core_pot_rule',id::text$from$, $to$'platform_core_pot_rule',rule_id::text$to$)
  ) as steps(from_text, to_text) loop
    if position(step.from_text in definition) = 0 then
      raise exception 'REPAIR_FRAGMENT_MISSING: % in %', step.from_text, target;
    end if;
    definition := replace(definition, step.from_text, step.to_text);
  end loop;
  execute definition;
end $repair$;

-- 4. Pouvoir de signature : l'alias c reprenait le nom de la variable du contrat.
select pg_temp.repair_broken_command_v1('public.record_contract_authority_v41(uuid,uuid,uuid,text,text,text,timestamptz,timestamptz,timestamptz,text,uuid)',
  $from$select c.*into c from public.contract_versions v join public.contracts c on c.id=v.contract_id where v.id=p_contract_version_id;$from$,
  $to$select agreement.*into c from public.contract_versions v join public.contracts agreement on agreement.id=v.contract_id where v.id=p_contract_version_id;$to$);

drop function pg_temp.repair_broken_command_v1(regprocedure, text, text);
