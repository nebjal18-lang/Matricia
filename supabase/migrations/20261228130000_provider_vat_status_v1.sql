-- Statut TVA du sous-traitant : déclaré avec justificatif, validé par la finance, daté et versionné,
-- puis appliqué à la fiscalité des devis.
--
-- Code Général des Impôts, édition 2026 (texte officiel de la DGI) :
--   art. 91-II-3° : les ventes et prestations des fabricants et prestataires personnes physiques dont
--                   le chiffre d'affaires annuel est au plus égal au seuil sont exonérées sans droit à
--                   déduction. Une fois assujettis, ils ne le remettent en cause qu'après trois années
--                   consécutives au plus égales à ce seuil.
--   art. 90-2°    : ces personnes peuvent opter pour l'assujettissement, pour trois années au moins ;
--                   l'option prend effet trente jours après le dépôt de la demande.
--
-- Le seuil et les durées sont des conditions d'une règle fiscale versionnée, créée en BROUILLON
-- (validation de l'expert-comptable en attente) : tant qu'elle n'est pas validée, aucune exonération
-- ne peut être validée ni appliquée. Les devis déjà émis gardent leur instantané figé.
-- Sans statut validé, la règle de la catégorie du service s'applique comme avant.

alter table public.tax_categories drop constraint tax_categories_category_kind_check;
alter table public.tax_categories add constraint tax_categories_category_kind_check
  check(category_kind in('SERVICE','FEE','DISTRIBUTION','PENALTY','CREDIT_NOTE','PROVIDER_EXEMPTION'));

insert into public.tax_categories(code,name_fr,name_ar,description_fr,description_ar,category_kind,requires_source_rule,status) values
 ('PROVIDER_SMALL_BUSINESS_EXEMPTION','Exonération du sous-traitant personne physique','إعفاء المناول الشخص الذاتي',
  'Prestations d’un sous-traitant personne physique exonéré selon son chiffre d’affaires annuel.',
  'خدمات مناول شخص ذاتي معفى حسب رقم معاملاته السنوي.','PROVIDER_EXEMPTION',false,'ACTIVE');

create function private.guard_vat_exemption_rule_v1() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
  if new.category_code='PROVIDER_SMALL_BUSINESS_EXEMPTION' and (
    new.rule_type<>'EXEMPT' or new.rate_basis_points<>0
    or coalesce(new.conditions->>'annual_turnover_ceiling_minor','')!~'^[1-9][0-9]{0,15}$'
    or coalesce(new.conditions->>'reversion_consecutive_years','')!~'^[1-5]$'
    or coalesce(new.conditions->>'option_minimum_years','')!~'^[1-5]$'
    or coalesce(new.conditions->>'option_effect_delay_days','')!~'^[0-9]{1,3}$'
  ) then
    raise exception 'VAT_EXEMPTION_CONDITIONS_REQUIRED' using errcode='22023';
  end if;
  return new;
end$$;
create trigger tax_rule_versions_vat_exemption_conditions before insert on public.tax_rule_versions
  for each row execute function private.guard_vat_exemption_rule_v1();

insert into public.tax_rule_versions(jurisdiction_code,category_code,version,rate_basis_points,effective_from,effective_to,status,
  professional_validation_status,rule_type,priority,conditions,legal_reference,rounding_strategy,content_hash,change_reason)
select 'MA','PROVIDER_SMALL_BUSINESS_EXEMPTION',1,0,date '2026-01-01',null,'DRAFT','PENDING','EXEMPT',100,x.conditions,x.legal_reference,
  'HALF_AWAY_FROM_ZERO_TO_MINOR_UNIT',
  private.canonical_request_hash(jsonb_build_object('jurisdiction','MA','category','PROVIDER_SMALL_BUSINESS_EXEMPTION','version',1,'rate_bps',0,'rule_type','EXEMPT','conditions',x.conditions,'legal_reference',x.legal_reference)),
  'Proposition de l’exonération des personnes physiques, en attente de validation de l’expert-comptable'
from (select
  jsonb_build_object('requires_accountant_validation',true,'annual_turnover_ceiling_minor',50000000,'reversion_consecutive_years',3,'option_minimum_years',3,'option_effect_delay_days',30) as conditions,
  'CGI 2026, art. 91-II-3° (personnes physiques, chiffre d’affaires annuel au plus égal à 500 000 DH) et art. 90-2° (option).' as legal_reference
) x;

-- Déclarations immuables : une nouvelle situation crée une nouvelle version.
create table public.provider_vat_status_declarations(
  id uuid primary key default extensions.gen_random_uuid(),
  provider_organization_id uuid not null references public.provider_profiles(provider_organization_id) on delete restrict,
  version integer not null check(version>0),
  status text not null check(status in('LIABLE','EXEMPT')),
  person_kind text not null check(person_kind in('NATURAL_PERSON','LEGAL_ENTITY')),
  liability_basis text check(liability_basis in('LEGAL_ENTITY','TURNOVER_ABOVE_CEILING','OPTION')),
  effective_from date not null check(effective_from between date '2000-01-01' and date '2200-12-31'),
  -- Date de dépôt de la demande d'option au service des impôts ; l'option prend effet après le délai de la règle.
  option_filed_on date check(option_filed_on between date '2000-01-01' and date '2200-12-31'),
  previously_liable boolean not null,
  turnover_history jsonb not null check(jsonb_typeof(turnover_history)='array' and jsonb_array_length(turnover_history)<=5),
  evidence_document_version_id uuid not null references public.provider_document_versions(id) on delete restrict,
  evidence_content_hash text not null check(evidence_content_hash~'^[0-9a-f]{64}$'),
  content_hash text not null check(content_hash~'^[0-9a-f]{64}$'),
  declared_by uuid not null references auth.users(id),
  correlation_id uuid not null,
  declared_at timestamptz not null default clock_timestamp(),
  unique(provider_organization_id,version),
  check((status='EXEMPT' and person_kind='NATURAL_PERSON' and liability_basis is null) or (status='LIABLE' and liability_basis is not null)),
  check((person_kind='LEGAL_ENTITY')=(liability_basis is not distinct from 'LEGAL_ENTITY')),
  check((liability_basis is not distinct from 'OPTION')=(option_filed_on is not null))
);
create table public.provider_vat_status_decisions(
  declaration_id uuid primary key references public.provider_vat_status_declarations(id) on delete restrict,
  decision text not null check(decision in('VALIDATED','REJECTED')),
  valid_until date,
  exemption_rule_version_id uuid references public.tax_rule_versions(id) on delete restrict,
  validation_reference text not null check(length(btrim(validation_reference)) between 3 and 500),
  reason text not null check(length(btrim(reason)) between 10 and 1000),
  declaration_content_hash text not null check(declaration_content_hash~'^[0-9a-f]{64}$'),
  decided_by uuid not null references auth.users(id),
  correlation_id uuid not null,
  decided_at timestamptz not null default clock_timestamp(),
  check(decision='VALIDATED' or (valid_until is null and exemption_rule_version_id is null))
);
-- Clôture d'une exonération par la finance (seuil dépassé, justificatif caduc) : jamais rétroactive.
create table public.provider_vat_status_endings(
  declaration_id uuid primary key references public.provider_vat_status_declarations(id) on delete restrict,
  ends_on date not null,
  validation_reference text not null check(length(btrim(validation_reference)) between 3 and 500),
  reason text not null check(length(btrim(reason)) between 10 and 1000),
  declaration_content_hash text not null check(declaration_content_hash~'^[0-9a-f]{64}$'),
  decided_by uuid not null references auth.users(id),
  correlation_id uuid not null,
  decided_at timestamptz not null default clock_timestamp()
);
create index provider_vat_status_endings_author_idx on public.provider_vat_status_endings(decided_by);
create trigger provider_vat_status_endings_immutable before update or delete on public.provider_vat_status_endings
  for each row execute function private.prevent_update_delete();
alter table public.provider_vat_status_endings enable row level security;
revoke all on public.provider_vat_status_endings from public,anon,authenticated,service_role;

create index provider_vat_status_declarations_evidence_idx on public.provider_vat_status_declarations(evidence_document_version_id);
create index provider_vat_status_declarations_author_idx on public.provider_vat_status_declarations(declared_by);
create index provider_vat_status_decisions_rule_idx on public.provider_vat_status_decisions(exemption_rule_version_id);
create index provider_vat_status_decisions_author_idx on public.provider_vat_status_decisions(decided_by);
create trigger provider_vat_status_declarations_immutable before update or delete on public.provider_vat_status_declarations
  for each row execute function private.prevent_update_delete();
create trigger provider_vat_status_decisions_immutable before update or delete on public.provider_vat_status_decisions
  for each row execute function private.prevent_update_delete();
alter table public.provider_vat_status_declarations enable row level security;
alter table public.provider_vat_status_decisions enable row level security;
revoke all on public.provider_vat_status_declarations,public.provider_vat_status_decisions from public,anon,authenticated,service_role;

-- Régime à une date : la dernière version validée qui a pris effet. Aucune version validée = null.
create function private.resolve_provider_vat_regime_v1(p_provider_organization_id uuid,p_on date) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare d record; rule public.tax_rule_versions%rowtype; result jsonb;
begin
  select x.id,x.version,x.status,x.effective_from,x.content_hash,least(y.valid_until,e.ends_on) as valid_until into d
  from public.provider_vat_status_declarations x
  join public.provider_vat_status_decisions y on y.declaration_id=x.id and y.decision='VALIDATED'
  left join public.provider_vat_status_endings e on e.declaration_id=x.id
  where x.provider_organization_id=p_provider_organization_id and x.effective_from<=p_on
  order by x.version desc limit 1;
  if not found then return null; end if;
  -- Une exonération échue ne vaut ni 0 % ni un assujettissement supposé : une nouvelle déclaration est exigée.
  if d.valid_until<p_on then raise exception 'PROVIDER_VAT_STATUS_EXPIRED' using errcode='55000'; end if;
  result:=jsonb_build_object('declaration_id',d.id,'version',d.version,'status',d.status,'effective_from',d.effective_from,
    'valid_until',d.valid_until,'content_hash',d.content_hash,'evaluated_on',p_on,'line_category_code',null);
  if d.status='LIABLE' then return result; end if;
  select * into rule from public.tax_rule_versions
  where jurisdiction_code='MA' and category_code='PROVIDER_SMALL_BUSINESS_EXEMPTION' and status='ACTIVE'
    and professional_validation_status='VALIDATED' and effective_from<=p_on and (effective_to is null or effective_to>=p_on);
  if not found then raise exception 'PROVIDER_VAT_EXEMPTION_RULE_UNAVAILABLE' using errcode='55000'; end if;
  return result||jsonb_build_object('line_category_code',rule.category_code,'exemption_rule_version_id',rule.id,'legal_reference',rule.legal_reference);
end$$;

create function private.resolve_quote_line_tax_category_v1(p_rfq_provider_id uuid,p_starts_on date) returns text
language sql stable security definer set search_path=pg_catalog,public,private as $$
  select coalesce(
    private.resolve_provider_vat_regime_v1(rp.provider_organization_id,p_starts_on)->>'line_category_code',
    private.resolve_quote_service_tax_policy_v1(rp.id)->>'category_code')
  from public.rfq_providers rp where rp.id=p_rfq_provider_id
$$;

create or replace function private.quote_payload_with_service_tax_v1(p_rfq_provider_id uuid,p_payload jsonb) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare policy jsonb; regime jsonb; line jsonb; starts_on date; category text;
begin
  policy:=private.resolve_quote_service_tax_policy_v1(p_rfq_provider_id);
  if p_payload->>'currency' is distinct from policy->>'currency' then raise exception 'QUOTE_CURRENCY_MUST_MATCH_REQUEST' using errcode='22023'; end if;
  starts_on:=(p_payload->>'proposed_start_date')::date;
  select private.resolve_provider_vat_regime_v1(rp.provider_organization_id,starts_on) into regime
  from public.rfq_providers rp where rp.id=p_rfq_provider_id;
  category:=coalesce(regime->>'line_category_code',policy->>'category_code');
  for line in select value from jsonb_array_elements(p_payload->'items') loop
    perform private.assert_quote_tax_rule((line->>'tax_rule_version_id')::uuid,category,starts_on);
  end loop;
  return (p_payload-'service_tax_policy_snapshot'-'provider_vat_status_snapshot')
    ||jsonb_build_object('service_tax_policy_snapshot',policy)
    ||jsonb_strip_nulls(jsonb_build_object('provider_vat_status_snapshot',regime));
end$$;

-- Un brouillon préparé sous un autre régime ne peut pas être soumis : il faut une nouvelle révision.
create function private.assert_quote_vat_regime_current_v1(p_quote_version_id uuid) returns void
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare v record;
begin
  select provider_organization_id,proposed_start_date,calculation_basis->'provider_vat_status_snapshot'->>'line_category_code' as category
  into v from public.quote_versions where id=p_quote_version_id;
  if (private.resolve_provider_vat_regime_v1(v.provider_organization_id,v.proposed_start_date)->>'line_category_code')
     is distinct from v.category then
    raise exception 'QUOTE_VAT_STATUS_CHANGED' using errcode='PT409';
  end if;
end$$;

revoke all on function private.guard_vat_exemption_rule_v1(),private.resolve_provider_vat_regime_v1(uuid,date),
  private.resolve_quote_line_tax_category_v1(uuid,date),private.quote_payload_with_service_tax_v1(uuid,jsonb),
  private.assert_quote_vat_regime_current_v1(uuid) from public,anon,authenticated,service_role;

-- Les commandes de devis gardent leurs OID, leurs droits et leurs gardes ; seule la source attendue est réécrite.
do $patch$
declare p record; definition text;
begin
  for p in select * from (values
    ('public.create_quote_revision_pre_cas_v1(uuid,jsonb,text,text,uuid)',
     $q$(private.resolve_quote_service_tax_policy_v1(rp.id)->>'category_code')$q$,
     $q$private.resolve_quote_line_tax_category_v1(rp.id,v_effective_on)$q$),
    ('public.create_quote_revision_legacy_0156(uuid,jsonb,text,text,uuid)',
     $q$jsonb_build_object('service_tax_policy_snapshot',p_payload->'service_tax_policy_snapshot')$q$,
     $q$jsonb_build_object('service_tax_policy_snapshot',p_payload->'service_tax_policy_snapshot')||jsonb_strip_nulls(jsonb_build_object('provider_vat_status_snapshot',p_payload->'provider_vat_status_snapshot'))$q$),
    ('public.submit_quote_pre_identity_v1(uuid,uuid,text,uuid)',
     $q$update public.quote_versions set lifecycle_status$q$,
     $q$perform private.assert_quote_vat_regime_current_v1(v_v.id);
 update public.quote_versions set lifecycle_status$q$)
  ) as t(signature,marker,replacement) loop
    definition:=pg_get_functiondef(p.signature::regprocedure);
    if (length(definition)-length(replace(definition,p.marker,'')))<>length(p.marker) then
      raise exception 'PROVIDER_VAT_PATCH_SOURCE_MISMATCH %',p.signature;
    end if;
    execute replace(definition,p.marker,p.replacement);
  end loop;
end$patch$;

create function public.declare_provider_vat_status_v1(p_provider_organization_id uuid,p_declaration jsonb,p_idempotency_key text,p_correlation_id uuid default extensions.gen_random_uuid()) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare
  actor uuid:=auth.uid(); today date:=private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')::date;
  v_status text; v_person text; v_basis text; v_from date; v_previous boolean; v_evidence uuid; v_history jsonb;
  v_filed date; delay_days integer;
  evidence record; next_version integer; declaration_id uuid; hash text; replay jsonb; response jsonb;
begin
  if actor is null or not private.has_org_role(p_provider_organization_id,array['PROVIDER_OWNER','PROVIDER_MANAGER','PROVIDER_ACCOUNTING'],actor)
     or not exists(select 1 from public.provider_profiles where provider_organization_id=p_provider_organization_id) then
    raise exception 'VAT_STATUS_PROVIDER_SCOPE_DENIED' using errcode='42501';
  end if;
  if p_declaration is null or jsonb_typeof(p_declaration)<>'object' or jsonb_typeof(p_declaration->'turnover_history') is distinct from 'array'
     or jsonb_array_length(p_declaration->'turnover_history')>5 then
    raise exception 'VAT_STATUS_DECLARATION_INVALID' using errcode='22023';
  end if;
  begin
    v_status:=p_declaration->>'status'; v_person:=p_declaration->>'person_kind';
    v_basis:=nullif(p_declaration->>'liability_basis','');
    v_from:=(p_declaration->>'effective_from')::date;
    v_filed:=nullif(p_declaration->>'option_filed_on','')::date;
    v_previous:=(p_declaration->>'previously_liable')::boolean;
    v_evidence:=(p_declaration->>'evidence_document_version_id')::uuid;
    if exists(select 1 from jsonb_array_elements(p_declaration->'turnover_history') e
              where coalesce(e->>'year','')!~'^20[0-9]{2}$' or coalesce(e->>'turnover_minor','')!~'^(0|[1-9][0-9]{0,15})$') then
      raise exception 'VAT_STATUS_DECLARATION_INVALID' using errcode='22023';
    end if;
    if (select count(*)<>count(distinct e->>'year') or bool_or((e->>'year')::integer>extract(year from today))
        from jsonb_array_elements(p_declaration->'turnover_history') e) then
      raise exception 'VAT_STATUS_DECLARATION_INVALID' using errcode='22023';
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('year',(e->>'year')::integer,'turnover_minor',e->>'turnover_minor') order by (e->>'year')::integer desc),'[]')
    into v_history from jsonb_array_elements(p_declaration->'turnover_history') e;
  exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
    raise exception 'VAT_STATUS_DECLARATION_INVALID' using errcode='22023';
  end;
  if v_status is null or v_person is null or v_from is null or v_previous is null or v_evidence is null
     or v_status not in('LIABLE','EXEMPT') or v_person not in('NATURAL_PERSON','LEGAL_ENTITY')
     or (v_status='EXEMPT' and (v_person<>'NATURAL_PERSON' or v_basis is not null))
     or (v_status='LIABLE' and (v_basis is null or (v_person='LEGAL_ENTITY')<>(v_basis='LEGAL_ENTITY') or v_basis not in('LEGAL_ENTITY','TURNOVER_ABOVE_CEILING','OPTION')))
     or v_from not between date '2000-01-01' and date '2200-12-31'
     or ((v_basis is not distinct from 'OPTION')<>(v_filed is not null))
     or (v_filed is not null and (v_filed<date '2000-01-01' or v_filed>today))
     or length(coalesce(p_idempotency_key,'')) not between 8 and 200 then
    raise exception 'VAT_STATUS_DECLARATION_INVALID' using errcode='22023';
  end if;
  if v_filed is not null then
    -- Le délai est celui de la règle en vigueur, à défaut de la proposition la plus récente.
    select (conditions->>'option_effect_delay_days')::integer into delay_days from public.tax_rule_versions
    where jurisdiction_code='MA' and category_code='PROVIDER_SMALL_BUSINESS_EXEMPTION' and status<>'RETIRED'
    order by (status='ACTIVE') desc,version desc limit 1;
    if delay_days is null then raise exception 'VAT_EXEMPTION_RULE_UNAVAILABLE' using errcode='55000'; end if;
    if v_from<v_filed+delay_days then raise exception 'VAT_OPTION_EFFECT_DELAY' using errcode='22023'; end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('provider.vat_status:'||p_provider_organization_id::text,0));
  hash:=private.canonical_request_hash(jsonb_build_object('provider',p_provider_organization_id,'status',v_status,'person_kind',v_person,
    'liability_basis',v_basis,'effective_from',v_from,'option_filed_on',v_filed,'previously_liable',v_previous,'turnover_history',v_history,'evidence',v_evidence));
  replay:=private.begin_contract_command(p_provider_organization_id,'provider.vat_status.declare',p_idempotency_key,hash,actor);
  if replay is not null then return replay; end if;

  select d.id,d.storage_object_path,d.content_hash into evidence
  from public.provider_document_versions d join public.provider_document_families f on f.id=d.family_id
  where d.id=v_evidence and d.provider_organization_id=p_provider_organization_id and f.document_kind='FISCAL'
    and d.status not in('REJECTED','EXPIRED','SUPERSEDED') and (d.expires_on is null or d.expires_on>=today);
  if not found then raise exception 'VAT_STATUS_EVIDENCE_REQUIRED' using errcode='22023'; end if;
  if not private.provider_document_is_clean(evidence.storage_object_path,evidence.content_hash) then
    raise exception 'VAT_STATUS_EVIDENCE_NOT_CLEAN' using errcode='55000';
  end if;
  if exists(select 1 from public.provider_vat_status_declarations x where x.provider_organization_id=p_provider_organization_id
            and not exists(select 1 from public.provider_vat_status_decisions y where y.declaration_id=x.id)) then
    raise exception 'VAT_STATUS_DECLARATION_PENDING' using errcode='55000';
  end if;
  if v_from<(select max(x.effective_from) from public.provider_vat_status_declarations x
             join public.provider_vat_status_decisions y on y.declaration_id=x.id and y.decision='VALIDATED'
             where x.provider_organization_id=p_provider_organization_id) then
    raise exception 'VAT_STATUS_BACKDATED' using errcode='22023';
  end if;
  select coalesce(max(version),0)+1 into next_version from public.provider_vat_status_declarations where provider_organization_id=p_provider_organization_id;
  insert into public.provider_vat_status_declarations(provider_organization_id,version,status,person_kind,liability_basis,effective_from,option_filed_on,previously_liable,turnover_history,evidence_document_version_id,evidence_content_hash,content_hash,declared_by,correlation_id)
  values(p_provider_organization_id,next_version,v_status,v_person,v_basis,v_from,v_filed,v_previous,v_history,evidence.id,evidence.content_hash,hash,actor,p_correlation_id)
  returning id into declaration_id;
  response:=jsonb_build_object('outcome','PROVIDER_VAT_STATUS_DECLARED','declaration_id',declaration_id,'version',next_version,'content_hash',hash);
  insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(p_provider_organization_id,actor,'USER','provider.vat_status.declared','provider_vat_status',declaration_id::text,p_correlation_id,
    jsonb_build_object('version',next_version,'status',v_status,'effective_from',v_from,'content_hash',hash),repeat('0',64));
  insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
  values(p_provider_organization_id,'provider_vat_status',declaration_id::text,'ProviderVatStatusDeclaredV1',p_correlation_id,response,p_idempotency_key);
  perform private.finish_contract_command(p_provider_organization_id,'provider.vat_status.declare',p_idempotency_key,response);
  return response;
end$$;

create function public.decide_provider_vat_status_v1(p_declaration_id uuid,p_decision text,p_valid_until date,p_validation_reference text,p_reason text,p_expected_content_hash text,p_idempotency_key text,p_correlation_id uuid default extensions.gen_random_uuid()) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare
  actor uuid:=auth.uid(); today date:=private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')::date;
  x public.provider_vat_status_declarations%rowtype; rule public.tax_rule_versions%rowtype; previous record;
  ceiling bigint; required_years integer; y integer; declared bigint; lock_from date; hash text; scope text; replay jsonb; response jsonb;
begin
  if not private.morocco_tax_admin(actor) then raise exception 'VAT_STATUS_FINANCE_AAL2_REQUIRED' using errcode='42501'; end if;
  select * into x from public.provider_vat_status_declarations where id=p_declaration_id;
  if x.id is null or actor=x.declared_by or private.is_active_org_member(x.provider_organization_id,actor) then
    raise exception 'VAT_STATUS_DECISION_DENIED' using errcode='42501';
  end if;
  if p_decision is null or p_decision not in('VALIDATED','REJECTED') or length(btrim(coalesce(p_validation_reference,''))) not between 3 and 500
     or length(btrim(coalesce(p_reason,''))) not between 10 and 1000 or length(coalesce(p_idempotency_key,'')) not between 8 and 200
     or (p_valid_until is not null and (p_decision<>'VALIDATED' or x.status<>'EXEMPT' or p_valid_until<x.effective_from)) then
    raise exception 'VAT_STATUS_DECISION_INVALID' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('provider.vat_status:'||x.provider_organization_id::text,0));
  scope:='provider.vat_status.decide.'||x.id::text;
  hash:=private.canonical_request_hash(jsonb_build_object('declaration',x.id,'decision',p_decision,'valid_until',p_valid_until,
    'validation_reference',btrim(p_validation_reference),'reason',btrim(p_reason),'content_hash',p_expected_content_hash));
  replay:=private.begin_contract_command(x.provider_organization_id,scope,p_idempotency_key,hash,actor);
  if replay is not null then return replay; end if;
  if exists(select 1 from public.provider_vat_status_decisions where declaration_id=x.id) then
    raise exception 'VAT_STATUS_ALREADY_DECIDED' using errcode='55000';
  end if;
  if x.content_hash is distinct from p_expected_content_hash then raise exception 'VAT_STATUS_STALE' using errcode='PT409'; end if;

  if p_decision='VALIDATED' then
    if not exists(select 1 from public.provider_document_versions d where d.id=x.evidence_document_version_id and d.content_hash=x.evidence_content_hash
                  and d.status not in('REJECTED','EXPIRED','SUPERSEDED') and (d.expires_on is null or d.expires_on>=today)
                  and private.provider_document_is_clean(d.storage_object_path,d.content_hash)) then
      raise exception 'VAT_STATUS_EVIDENCE_REQUIRED' using errcode='55000';
    end if;
    select d.effective_from,d.status,d.liability_basis into previous from public.provider_vat_status_declarations d
    join public.provider_vat_status_decisions z on z.declaration_id=d.id and z.decision='VALIDATED'
    where d.provider_organization_id=x.provider_organization_id order by d.version desc limit 1;
    if x.effective_from<previous.effective_from then raise exception 'VAT_STATUS_BACKDATED' using errcode='22023'; end if;
    if x.status='EXEMPT' then
      select * into rule from public.tax_rule_versions
      where jurisdiction_code='MA' and category_code='PROVIDER_SMALL_BUSINESS_EXEMPTION' and status='ACTIVE'
        and professional_validation_status='VALIDATED' and effective_from<=x.effective_from and (effective_to is null or effective_to>=x.effective_from);
      if rule.id is null then raise exception 'VAT_EXEMPTION_RULE_UNAVAILABLE' using errcode='55000'; end if;
      ceiling:=(rule.conditions->>'annual_turnover_ceiling_minor')::bigint;
      -- Retour à l'exonération : les années consécutives exigées remplacent la seule dernière année.
      required_years:=case when x.previously_liable or exists(
          select 1 from public.provider_vat_status_declarations d join public.provider_vat_status_decisions z on z.declaration_id=d.id and z.decision='VALIDATED'
          where d.provider_organization_id=x.provider_organization_id and d.status='LIABLE')
        then (rule.conditions->>'reversion_consecutive_years')::integer else 1 end;
      for y in 1..required_years loop
        select (e->>'turnover_minor')::bigint into declared from jsonb_array_elements(x.turnover_history) e
        where (e->>'year')::integer=extract(year from x.effective_from)::integer-y;
        if declared is null then raise exception 'VAT_EXEMPTION_TURNOVER_HISTORY_INCOMPLETE' using errcode='55000'; end if;
        if declared>ceiling then raise exception 'VAT_EXEMPTION_TURNOVER_ABOVE_CEILING' using errcode='55000'; end if;
      end loop;
      -- Option : l'assujettissement choisi vaut pour la durée minimale à partir de sa prise d'effet.
      select min(d.effective_from) into lock_from from public.provider_vat_status_declarations d
      join public.provider_vat_status_decisions z on z.declaration_id=d.id and z.decision='VALIDATED'
      where d.provider_organization_id=x.provider_organization_id and d.liability_basis='OPTION'
        and d.version>coalesce((select max(e.version) from public.provider_vat_status_declarations e
          join public.provider_vat_status_decisions f on f.declaration_id=e.id and f.decision='VALIDATED'
          where e.provider_organization_id=x.provider_organization_id and e.status='EXEMPT'),0);
      if x.effective_from<(lock_from+make_interval(years=>(rule.conditions->>'option_minimum_years')::integer))::date then
        raise exception 'VAT_OPTION_MINIMUM_PERIOD' using errcode='55000';
      end if;
    end if;
  end if;

  insert into public.provider_vat_status_decisions(declaration_id,decision,valid_until,exemption_rule_version_id,validation_reference,reason,declaration_content_hash,decided_by,correlation_id)
  values(x.id,p_decision,p_valid_until,rule.id,btrim(p_validation_reference),btrim(p_reason),x.content_hash,actor,p_correlation_id);
  response:=jsonb_build_object('outcome',case p_decision when 'VALIDATED' then 'PROVIDER_VAT_STATUS_VALIDATED' else 'PROVIDER_VAT_STATUS_REJECTED' end,
    'declaration_id',x.id,'version',x.version);
  insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(x.provider_organization_id,actor,'USER','provider.vat_status.decided','provider_vat_status',x.id::text,p_correlation_id,
    jsonb_build_object('decision',p_decision,'valid_until',p_valid_until,'validation_reference',btrim(p_validation_reference),'content_hash',x.content_hash,'exemption_rule_version_id',rule.id),repeat('0',64));
  insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
  values(x.provider_organization_id,'provider_vat_status',x.id::text,'ProviderVatStatusDecidedV1',p_correlation_id,response,p_idempotency_key);
  perform private.finish_contract_command(x.provider_organization_id,scope,p_idempotency_key,response);
  return response;
end$$;

-- Lecture du sous-traitant : versions, décisions, justificatifs utilisables et régime du jour.
create function public.end_provider_vat_exemption_v1(p_declaration_id uuid,p_ends_on date,p_validation_reference text,p_reason text,p_expected_content_hash text,p_idempotency_key text,p_correlation_id uuid default extensions.gen_random_uuid()) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare
  actor uuid:=auth.uid(); today date:=private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')::date;
  x public.provider_vat_status_declarations%rowtype; y public.provider_vat_status_decisions%rowtype;
  hash text; scope text; replay jsonb; response jsonb;
begin
  if not private.morocco_tax_admin(actor) then raise exception 'VAT_STATUS_FINANCE_AAL2_REQUIRED' using errcode='42501'; end if;
  select * into x from public.provider_vat_status_declarations where id=p_declaration_id;
  if x.id is null or actor=x.declared_by or private.is_active_org_member(x.provider_organization_id,actor) then
    raise exception 'VAT_STATUS_DECISION_DENIED' using errcode='42501';
  end if;
  if p_ends_on is null or p_ends_on<today or p_ends_on<x.effective_from or length(btrim(coalesce(p_validation_reference,''))) not between 3 and 500
     or length(btrim(coalesce(p_reason,''))) not between 10 and 1000 or length(coalesce(p_idempotency_key,'')) not between 8 and 200 then
    raise exception 'VAT_STATUS_END_INVALID' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('provider.vat_status:'||x.provider_organization_id::text,0));
  scope:='provider.vat_status.end.'||x.id::text;
  hash:=private.canonical_request_hash(jsonb_build_object('declaration',x.id,'ends_on',p_ends_on,
    'validation_reference',btrim(p_validation_reference),'reason',btrim(p_reason),'content_hash',p_expected_content_hash));
  replay:=private.begin_contract_command(x.provider_organization_id,scope,p_idempotency_key,hash,actor);
  if replay is not null then return replay; end if;
  select * into y from public.provider_vat_status_decisions where declaration_id=x.id;
  if x.status<>'EXEMPT' or y.decision is distinct from 'VALIDATED' or exists(
       select 1 from public.provider_vat_status_declarations d join public.provider_vat_status_decisions z on z.declaration_id=d.id and z.decision='VALIDATED'
       where d.provider_organization_id=x.provider_organization_id and d.version>x.version) then
    raise exception 'VAT_STATUS_END_NOT_APPLICABLE' using errcode='55000';
  end if;
  if exists(select 1 from public.provider_vat_status_endings where declaration_id=x.id) then
    raise exception 'VAT_STATUS_ALREADY_ENDED' using errcode='55000';
  end if;
  if p_ends_on>=y.valid_until then raise exception 'VAT_STATUS_END_INVALID' using errcode='22023'; end if;
  if x.content_hash is distinct from p_expected_content_hash then raise exception 'VAT_STATUS_STALE' using errcode='PT409'; end if;
  insert into public.provider_vat_status_endings(declaration_id,ends_on,validation_reference,reason,declaration_content_hash,decided_by,correlation_id)
  values(x.id,p_ends_on,btrim(p_validation_reference),btrim(p_reason),x.content_hash,actor,p_correlation_id);
  response:=jsonb_build_object('outcome','PROVIDER_VAT_EXEMPTION_ENDED','declaration_id',x.id,'ends_on',p_ends_on);
  insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(x.provider_organization_id,actor,'USER','provider.vat_status.ended','provider_vat_status',x.id::text,p_correlation_id,
    jsonb_build_object('ends_on',p_ends_on,'validation_reference',btrim(p_validation_reference),'content_hash',x.content_hash),repeat('0',64));
  insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
  values(x.provider_organization_id,'provider_vat_status',x.id::text,'ProviderVatExemptionEndedV1',p_correlation_id,response,p_idempotency_key);
  perform private.finish_contract_command(x.provider_organization_id,scope,p_idempotency_key,response);
  return response;
end$$;

create function public.get_provider_vat_status_v1(p_provider_organization_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare actor uuid:=auth.uid(); today date:=private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')::date; regime jsonb; blocked text;
begin
  if actor is null or not private.has_org_role(p_provider_organization_id,array['PROVIDER_OWNER','PROVIDER_MANAGER','PROVIDER_ACCOUNTING','PROVIDER_SALES','PROVIDER_VIEWER'],actor) then
    raise exception 'VAT_STATUS_PROVIDER_SCOPE_DENIED' using errcode='42501';
  end if;
  begin regime:=private.resolve_provider_vat_regime_v1(p_provider_organization_id,today);
  exception when sqlstate '55000' then blocked:=sqlerrm; end;
  return jsonb_build_object(
    'can_declare',private.has_org_role(p_provider_organization_id,array['PROVIDER_OWNER','PROVIDER_MANAGER','PROVIDER_ACCOUNTING'],actor),
    'today',today,
    'current_status',regime->>'status',
    'blocked_reason',blocked,
    'ceiling_minor',(select conditions->>'annual_turnover_ceiling_minor' from public.tax_rule_versions
      where jurisdiction_code='MA' and category_code='PROVIDER_SMALL_BUSINESS_EXEMPTION' and status<>'RETIRED'
      order by (status='ACTIVE') desc,version desc limit 1),
    'declarations',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'version',x.version,'status',x.status,'person_kind',x.person_kind,
        'liability_basis',x.liability_basis,'effective_from',x.effective_from,'option_filed_on',x.option_filed_on,'previously_liable',x.previously_liable,
        'turnover_history',x.turnover_history,'evidence_document_version_id',x.evidence_document_version_id,'declared_at',x.declared_at,
        'decision',y.decision,'valid_until',least(y.valid_until,e.ends_on),'reason',y.reason,'ending_reason',e.reason,'decided_at',y.decided_at) order by x.version desc)
      from public.provider_vat_status_declarations x left join public.provider_vat_status_decisions y on y.declaration_id=x.id
      left join public.provider_vat_status_endings e on e.declaration_id=x.id
      where x.provider_organization_id=p_provider_organization_id),'[]'),
    'evidence_options',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'code',f.code,'version_number',d.version_number,'created_at',d.created_at) order by d.created_at desc)
      from public.provider_document_versions d join public.provider_document_families f on f.id=d.family_id
      where d.provider_organization_id=p_provider_organization_id and f.document_kind='FISCAL' and d.status not in('REJECTED','EXPIRED','SUPERSEDED')
        and (d.expires_on is null or d.expires_on>=today) and private.provider_document_is_clean(d.storage_object_path,d.content_hash)),'[]'));
end$$;

-- Périodes validées, pour que l'écran de devis propose la règle qui sera exigée à la date choisie.
-- Interne : servie avec les classifications fiscales des devis, après leur contrôle de périmètre.
create function private.provider_vat_regime_periods_v1(p_provider_organization_id uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public as $$
  with v as (
      select x.status,x.effective_from,least(y.valid_until,e.ends_on) as valid_until,lead(x.effective_from) over(order by x.version) as next_from
      from public.provider_vat_status_declarations x
      join public.provider_vat_status_decisions y on y.declaration_id=x.id and y.decision='VALIDATED'
      left join public.provider_vat_status_endings e on e.declaration_id=x.id
      where x.provider_organization_id=p_provider_organization_id
    ), periods as (
      select effective_from as starts_on,
        case when valid_until is not null and (next_from is null or valid_until<next_from-1) then valid_until else next_from-1 end as ends_on,
        status as regime
      from v where next_from is null or next_from>effective_from
      union all
      select valid_until+1,next_from-1,'EXPIRED' from v where valid_until is not null and (next_from is null or valid_until<next_from-1)
    )
    select jsonb_build_object('exemption_category_code','PROVIDER_SMALL_BUSINESS_EXEMPTION',
      'periods',coalesce(jsonb_agg(jsonb_build_object('starts_on',starts_on,'ends_on',ends_on,'regime',regime) order by starts_on),'[]'))
    from periods
$$;

-- File de la finance : en attente d'abord, puis les dernières décisions.
create function public.list_provider_vat_status_reviews_v1() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
begin
  if not private.morocco_tax_admin(auth.uid()) then raise exception 'VAT_STATUS_FINANCE_AAL2_REQUIRED' using errcode='42501'; end if;
  return jsonb_build_object(
    'exemption_rule',(select jsonb_build_object('id',id,'version',version,'status',status,'effective_from',effective_from,
        'ceiling_minor',conditions->>'annual_turnover_ceiling_minor','reversion_years',conditions->>'reversion_consecutive_years',
        'option_years',conditions->>'option_minimum_years','option_delay_days',conditions->>'option_effect_delay_days')
      from public.tax_rule_versions where jurisdiction_code='MA' and category_code='PROVIDER_SMALL_BUSINESS_EXEMPTION' and status<>'RETIRED'
      order by (status='ACTIVE') desc,version desc limit 1),
    'pending_count',(select count(*) from public.provider_vat_status_declarations x
      where not exists(select 1 from public.provider_vat_status_decisions y where y.declaration_id=x.id)),
    'items',coalesce((select jsonb_agg(to_jsonb(q) order by q.decision is not null,q.declared_at desc,q.id) from (
      select x.id,x.provider_organization_id,o.display_name as provider_name,x.version,x.status,x.person_kind,x.liability_basis,x.effective_from,
        x.option_filed_on,x.previously_liable,x.turnover_history,x.evidence_document_version_id,x.content_hash,x.declared_at,x.declared_by=auth.uid() as declared_by_me,
        y.decision,least(y.valid_until,e.ends_on) as valid_until,y.validation_reference,y.reason,e.reason as ending_reason,y.decided_at,
        coalesce(x.status='EXEMPT' and y.decision='VALIDATED' and e.declaration_id is null
          and (y.valid_until is null or y.valid_until>private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')::date)
          and not private.is_active_org_member(x.provider_organization_id,auth.uid()) and x.declared_by<>auth.uid()
          and not exists(select 1 from public.provider_vat_status_declarations d join public.provider_vat_status_decisions z on z.declaration_id=d.id and z.decision='VALIDATED'
            where d.provider_organization_id=x.provider_organization_id and d.version>x.version),false) as can_end
      from public.provider_vat_status_declarations x
      join public.organizations o on o.id=x.provider_organization_id
      left join public.provider_vat_status_decisions y on y.declaration_id=x.id
      left join public.provider_vat_status_endings e on e.declaration_id=x.id
      order by y.decision is not null,x.declared_at desc,x.id limit 100
    ) q),'[]'));
end$$;

revoke all on function public.declare_provider_vat_status_v1(uuid,jsonb,text,uuid),
  public.decide_provider_vat_status_v1(uuid,text,date,text,text,text,text,uuid),
  public.get_provider_vat_status_v1(uuid),public.list_provider_vat_status_reviews_v1(),
  public.end_provider_vat_exemption_v1(uuid,date,text,text,text,text,uuid),
  private.provider_vat_regime_periods_v1(uuid) from public,anon,authenticated,service_role;
grant execute on function public.declare_provider_vat_status_v1(uuid,jsonb,text,uuid),
  public.decide_provider_vat_status_v1(uuid,text,date,text,text,text,text,uuid),
  public.get_provider_vat_status_v1(uuid),public.list_provider_vat_status_reviews_v1(),
  public.end_provider_vat_exemption_v1(uuid,date,text,text,text,text,uuid) to authenticated;

do $patch$
declare definition text; marker constant text:='return result;';
begin
  definition:=pg_get_functiondef('public.list_provider_quote_service_tax_policies_v1(uuid,uuid[])'::regprocedure);
  if (length(definition)-length(replace(definition,marker,'')))<>length(marker) then
    raise exception 'PROVIDER_VAT_PATCH_SOURCE_MISMATCH list_provider_quote_service_tax_policies_v1';
  end if;
  execute replace(definition,marker,
    $q$return coalesce((select jsonb_agg(entry||jsonb_build_object('provider_vat',private.provider_vat_regime_periods_v1(p_provider_organization_id))) from jsonb_array_elements(result) entry),'[]');$q$);
end$patch$;

notify pgrst,'reload schema';
