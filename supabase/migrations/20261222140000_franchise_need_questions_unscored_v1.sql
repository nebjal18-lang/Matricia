-- A question a franchise adds for its territory ranks the needs there but does not count in the maturity score, so that a
-- note out of 100 stays comparable from one territory to another. Same function as 20261221130000, with 'scored' false.
create or replace function private.prediagnostic_rules_with_franchise_v1(p_rules jsonb, p_franchise_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare
 v_result jsonb := p_rules;
 q jsonb;
 v_index integer;
 v_question jsonb;
 v_orders jsonb;
begin
 if p_franchise_id is null or p_rules is null then return p_rules; end if;
 for q in select value from jsonb_array_elements(public.get_franchise_need_questions_v1(p_franchise_id)) loop
  select d.ordinality - 1 into v_index from jsonb_array_elements(v_result->'domains') with ordinality d(value, ordinality) where d.value->>'id' = q->>'domain';
  continue when v_index is null;
  v_question := jsonb_build_object('id', 'F' || translate(substr(md5(p_franchise_id::text || '/' || (q->>'key')), 1, 5), '0123456789abcdef', 'ABCDEFGHIJKLMNOP') || '-S1', 'kind', 'S', 'scored', false, 'fr', q->>'fr', 'ar', q->>'ar',
   'options', (select jsonb_agg(jsonb_build_object('id', chr(96 + o.ordinality::integer), 'fr', o.value->>'fr', 'ar', o.value->>'ar',
      'effects', jsonb_build_array(jsonb_build_object('service', o.value->>'service_code', 'delta', 2)),
      'exclude', '[]'::jsonb, 'urgent', false, 'closesCategory', false) order by o.ordinality)
     from jsonb_array_elements(q->'options') with ordinality o(value, ordinality)));
  v_result := jsonb_set(v_result, array['domains', v_index::text, 'questions'], (v_result->'domains'->v_index->'questions') || jsonb_build_array(v_question));
  -- Territory questions come first in every question order of the domain, so that a client of the franchise is always asked them.
  select coalesce(jsonb_object_agg(e.key, jsonb_build_array(v_question->'id') || e.value), '{}'::jsonb) into v_orders
    from jsonb_each(coalesce(v_result->'domains'->v_index->'orders', '{}'::jsonb)) e;
  v_result := jsonb_set(v_result, array['domains', v_index::text, 'orders'], v_orders);
 end loop;
 return v_result;
end$$;
