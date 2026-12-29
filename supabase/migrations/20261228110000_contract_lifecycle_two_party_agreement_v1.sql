-- Conditions et obligations d'un contrat : elles n'existent qu'après l'accord des deux parties.
-- Dahir des obligations et contrats, art. 19 : « La convention n'est parfaite que par l'accord des
-- parties ». Une partie propose, l'autre accepte ou refuse exactement ce contenu, l'auteur peut retirer.
-- Avant cette migration, record_contract_lifecycle_bundle_v41 échouait à chaque appel ; réparée telle
-- quelle, elle aurait permis au seul client de fixer des obligations définitives pour le sous-traitant.

create table public.contract_lifecycle_proposals(
 id uuid primary key default extensions.gen_random_uuid(),
 contract_id uuid not null references public.contracts(id) on delete restrict,
 contract_version_id uuid not null,
 proposer_organization_id uuid not null references public.organizations(id) on delete restrict,
 terms jsonb not null check(jsonb_typeof(terms)='object'),
 annexes jsonb not null check(jsonb_typeof(annexes)='array'),
 obligations jsonb not null check(jsonb_typeof(obligations)='array'),
 content_hash text not null check(content_hash~'^[0-9a-f]{64}$'),
 proposed_by uuid not null references auth.users(id),
 proposed_at timestamptz not null default clock_timestamp(),
 foreign key(contract_version_id,contract_id) references public.contract_versions(id,contract_id) on delete restrict
);
create table public.contract_lifecycle_proposal_decisions(
 proposal_id uuid primary key references public.contract_lifecycle_proposals(id) on delete restrict,
 contract_id uuid not null references public.contracts(id) on delete restrict,
 decision text not null check(decision in('ACCEPTED','REJECTED','WITHDRAWN')),
 decider_organization_id uuid not null references public.organizations(id) on delete restrict,
 reason text not null check(length(btrim(reason)) between 3 and 1000),
 decided_by uuid not null references auth.users(id),
 decided_at timestamptz not null default clock_timestamp()
);
create index contract_lifecycle_proposals_version_idx on public.contract_lifecycle_proposals(contract_version_id,proposed_at desc);
create index contract_lifecycle_proposals_contract_idx on public.contract_lifecycle_proposals(contract_id);
create index contract_lifecycle_decisions_contract_idx on public.contract_lifecycle_proposal_decisions(contract_id);

do $$declare t text; begin
 foreach t in array array['contract_lifecycle_proposals','contract_lifecycle_proposal_decisions'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy %I on public.%I for select to authenticated using(private.contract_party_access(contract_id))',t||'_party_read',t);
  execute format('create trigger %I before update or delete on public.%I for each row execute function private.prevent_v41_legal_history_change()',t||'_immutable',t);
 end loop;
end$$;

-- Organisation au nom de laquelle la personne peut engager ou trancher. Une personne habilitée des
-- deux côtés ne peut agir pour aucun : elle accepterait sa propre proposition.
create function private.contract_commitment_organization_v1(p_contract_id uuid,p_actor uuid)
returns uuid language sql stable security definer set search_path=pg_catalog,public,private as $$
 select case
  when side.client_side and side.provider_side then null
  when side.client_side then side.client_organization_id
  when side.provider_side then side.provider_organization_id
 end
 from (select c.client_organization_id,c.provider_organization_id,
   private.has_org_role(c.client_organization_id,array['CLIENT_OWNER','CLIENT_ADMIN'],p_actor) as client_side,
   private.has_org_role(c.provider_organization_id,array['PROVIDER_OWNER','PROVIDER_MANAGER'],p_actor) as provider_side
  from public.contracts c where c.id=p_contract_id) side
$$;

create function private.apply_contract_lifecycle_bundle_v1(p_contract_id uuid,p_contract_version_id uuid,p_terms jsonb,p_annexes jsonb,p_obligations jsonb,p_creator uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare agreement public.contracts%rowtype; item jsonb; new_terms_id uuid; annex_count integer:=0; obligation_count integer:=0;
begin
 select * into agreement from public.contracts where id=p_contract_id;
 insert into public.contract_lifecycle_terms(contract_id,contract_version_id,effective_at,expires_at,renewal_mode,renewal_notice_days,suspension_terms,termination_terms,document_priority,clauses_version,legal_hold_required,content_hash,created_by)
 values(p_contract_id,p_contract_version_id,(p_terms->>'effective_at')::timestamptz,nullif(p_terms->>'expires_at','')::timestamptz,p_terms->>'renewal_mode',(p_terms->>'renewal_notice_days')::integer,p_terms->'suspension_terms',p_terms->'termination_terms',p_terms->'document_priority',p_terms->>'clauses_version',coalesce((p_terms->>'legal_hold_required')::boolean,false),p_terms->>'content_hash',p_creator)
 returning id into new_terms_id;
 for item in select value from jsonb_array_elements(p_annexes) loop
  if not(item?&array['annex_key','version','priority','title_fr','title_ar','document_hash']) then raise exception 'INVALID_CONTRACT_ANNEX' using errcode='22023'; end if;
  insert into public.contract_annex_versions(contract_id,contract_version_id,annex_key,version,priority,title_fr,title_ar,document_hash,created_by)
  values(p_contract_id,p_contract_version_id,item->>'annex_key',(item->>'version')::integer,(item->>'priority')::integer,item->>'title_fr',item->>'title_ar',item->>'document_hash',p_creator);
  annex_count:=annex_count+1;
 end loop;
 for item in select value from jsonb_array_elements(p_obligations) loop
  if not(item?&array['obligation_key','obligor_organization_id','beneficiary_organization_id','due_rule','acceptance_rule','notice_rule','content_hash']) then raise exception 'INVALID_CONTRACT_OBLIGATION' using errcode='22023'; end if;
  if (item->>'obligor_organization_id')::uuid not in(agreement.client_organization_id,agreement.provider_organization_id)
     or (item->>'beneficiary_organization_id')::uuid not in(agreement.client_organization_id,agreement.provider_organization_id)
  then raise exception 'CONTRACT_OBLIGATION_PARTY_INVALID' using errcode='22023'; end if;
  insert into public.contract_obligation_definitions(contract_id,contract_version_id,obligation_key,obligor_organization_id,beneficiary_organization_id,due_rule,acceptance_rule,notice_rule,content_hash,created_by)
  values(p_contract_id,p_contract_version_id,item->>'obligation_key',(item->>'obligor_organization_id')::uuid,(item->>'beneficiary_organization_id')::uuid,item->'due_rule',item->'acceptance_rule',item->'notice_rule',item->>'content_hash',p_creator);
  obligation_count:=obligation_count+1;
 end loop;
 return jsonb_build_object('terms_id',new_terms_id,'annex_count',annex_count,'obligation_count',obligation_count);
end$$;
revoke all on function private.contract_commitment_organization_v1(uuid,uuid),private.apply_contract_lifecycle_bundle_v1(uuid,uuid,jsonb,jsonb,jsonb,uuid) from public,anon,authenticated,service_role;

-- L'appel existant devient une proposition : rien n'est enregistré tant que l'autre partie n'accepte pas.
create or replace function public.record_contract_lifecycle_bundle_v41(p_contract_version_id uuid,p_terms jsonb,p_annexes jsonb,p_obligations jsonb,p_idempotency_key text,p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare a uuid:=auth.uid(); agreement public.contracts%rowtype; side uuid; h text; cached jsonb; r jsonb; scope text; new_proposal_id uuid;
begin
 select contract.* into agreement from public.contract_versions v join public.contracts contract on contract.id=v.contract_id where v.id=p_contract_version_id;
 if found then side:=private.contract_commitment_organization_v1(agreement.id,a); end if;
 if a is null or side is null then raise exception 'CONTRACT_LIFECYCLE_CONFIG_DENIED' using errcode='42501'; end if;
 if jsonb_typeof(p_terms) is distinct from 'object' or jsonb_typeof(p_annexes) is distinct from 'array' or jsonb_typeof(p_obligations) is distinct from 'array'
    or not(p_terms?&array['effective_at','renewal_mode','renewal_notice_days','suspension_terms','termination_terms','document_priority','clauses_version','content_hash'])
 then raise exception 'INVALID_CONTRACT_LIFECYCLE_BUNDLE' using errcode='22023'; end if;
 h:=private.canonical_request_hash(jsonb_build_object('contract_version',p_contract_version_id,'terms',p_terms,'annexes',p_annexes,'obligations',p_obligations));
 scope:='contract.lifecycle.propose.'||p_contract_version_id::text;
 cached:=private.begin_contract_command(side,scope,p_idempotency_key,h,a);
 if cached is not null then return cached; end if;
 perform pg_advisory_xact_lock(hashtextextended('contract-lifecycle:'||agreement.id::text,0));
 select * into agreement from public.contracts where id=agreement.id for share;
 if agreement.status in('COMPLETED','TERMINATED') or not exists(select 1 from public.contract_versions v where v.id=p_contract_version_id and v.version=agreement.current_version)
 then raise exception 'CONTRACT_LIFECYCLE_VERSION_OUTDATED' using errcode='PT409'; end if;
 if exists(select 1 from public.contract_lifecycle_terms t where t.contract_version_id=p_contract_version_id)
 then raise exception 'CONTRACT_LIFECYCLE_ALREADY_AGREED' using errcode='55000'; end if;
 if exists(select 1 from public.contract_lifecycle_proposals p where p.contract_version_id=p_contract_version_id
   and not exists(select 1 from public.contract_lifecycle_proposal_decisions d where d.proposal_id=p.id))
 then raise exception 'CONTRACT_LIFECYCLE_PROPOSAL_PENDING' using errcode='55000'; end if;
 -- Essai annulé aussitôt : la proposition doit pouvoir être enregistrée telle quelle le jour de l'accord.
 begin
  perform private.apply_contract_lifecycle_bundle_v1(agreement.id,p_contract_version_id,p_terms,p_annexes,p_obligations,a);
  raise exception 'CONTRACT_LIFECYCLE_DRY_RUN';
 exception
  when raise_exception then
   if sqlerrm<>'CONTRACT_LIFECYCLE_DRY_RUN' then raise; end if;
  when data_exception or integrity_constraint_violation then
   if sqlerrm like 'INVALID\_CONTRACT%' or sqlerrm like 'CONTRACT\_%' then raise; end if;
   raise exception 'INVALID_CONTRACT_LIFECYCLE_BUNDLE' using errcode='22023';
 end;
 insert into public.contract_lifecycle_proposals(contract_id,contract_version_id,proposer_organization_id,terms,annexes,obligations,content_hash,proposed_by)
 values(agreement.id,p_contract_version_id,side,p_terms,p_annexes,p_obligations,h,a) returning id into new_proposal_id;
 r:=jsonb_build_object('outcome','CONTRACT_LIFECYCLE_BUNDLE_PROPOSED','contract_id',agreement.id,'contract_version_id',p_contract_version_id,'proposal_id',new_proposal_id,'content_hash',h,
  'awaiting_organization_id',case when side=agreement.client_organization_id then agreement.provider_organization_id else agreement.client_organization_id end);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(side,a,'USER','contract.lifecycle_bundle.proposed','contract',agreement.id::text,p_correlation_id,r,repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values(side,'contract',agreement.id::text,'ContractLifecycleBundleProposedV1',p_correlation_id,r,'contract.lifecycle.proposed:'||new_proposal_id::text);
 perform private.finish_contract_command(side,scope,p_idempotency_key,r);
 return r;
end$$;

create function public.decide_contract_lifecycle_bundle_v41(p_proposal_id uuid,p_expected_content_hash text,p_decision text,p_reason text,p_idempotency_key text,p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare a uuid:=auth.uid(); proposal public.contract_lifecycle_proposals%rowtype; agreement public.contracts%rowtype; side uuid; h text; cached jsonb; r jsonb; scope text; applied jsonb:='{}'::jsonb; recorded text;
begin
 select * into proposal from public.contract_lifecycle_proposals where id=p_proposal_id;
 if found then side:=private.contract_commitment_organization_v1(proposal.contract_id,a); end if;
 if a is null or side is null then raise exception 'CONTRACT_LIFECYCLE_DECISION_DENIED' using errcode='42501'; end if;
 if p_decision is null or p_decision not in('ACCEPT','REJECT','WITHDRAW') or length(btrim(coalesce(p_reason,''))) not between 3 and 1000
 then raise exception 'INVALID_CONTRACT_LIFECYCLE_DECISION' using errcode='22023'; end if;
 -- Retrait par l'auteur ; acceptation ou refus par l'autre partie, jamais par la même personne.
 if (p_decision='WITHDRAW' and side<>proposal.proposer_organization_id)
    or (p_decision<>'WITHDRAW' and (side=proposal.proposer_organization_id or a=proposal.proposed_by))
 then raise exception 'CONTRACT_LIFECYCLE_COUNTERPARTY_REQUIRED' using errcode='42501'; end if;
 h:=private.canonical_request_hash(jsonb_build_object('proposal',proposal.id,'content_hash',p_expected_content_hash,'decision',p_decision,'reason',btrim(p_reason)));
 scope:='contract.lifecycle.decide.'||proposal.id::text;
 cached:=private.begin_contract_command(side,scope,p_idempotency_key,h,a);
 if cached is not null then return cached; end if;
 perform pg_advisory_xact_lock(hashtextextended('contract-lifecycle:'||proposal.contract_id::text,0));
 if exists(select 1 from public.contract_lifecycle_proposal_decisions d where d.proposal_id=proposal.id)
 then raise exception 'CONTRACT_LIFECYCLE_ALREADY_DECIDED' using errcode='55000'; end if;
 if proposal.content_hash is distinct from p_expected_content_hash then raise exception 'CONTRACT_LIFECYCLE_PROPOSAL_CHANGED' using errcode='PT409'; end if;
 if p_decision='ACCEPT' then
  select * into agreement from public.contracts where id=proposal.contract_id for share;
  if agreement.status in('COMPLETED','TERMINATED') or not exists(select 1 from public.contract_versions v where v.id=proposal.contract_version_id and v.version=agreement.current_version)
  then raise exception 'CONTRACT_LIFECYCLE_VERSION_OUTDATED' using errcode='PT409'; end if;
  applied:=private.apply_contract_lifecycle_bundle_v1(proposal.contract_id,proposal.contract_version_id,proposal.terms,proposal.annexes,proposal.obligations,proposal.proposed_by);
 end if;
 recorded:=case p_decision when 'ACCEPT' then 'ACCEPTED' when 'REJECT' then 'REJECTED' else 'WITHDRAWN' end;
 insert into public.contract_lifecycle_proposal_decisions(proposal_id,contract_id,decision,decider_organization_id,reason,decided_by)
 values(proposal.id,proposal.contract_id,recorded,side,btrim(p_reason),a);
 r:=jsonb_build_object('outcome','CONTRACT_LIFECYCLE_BUNDLE_'||recorded,'contract_id',proposal.contract_id,'contract_version_id',proposal.contract_version_id,'proposal_id',proposal.id)||applied;
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(side,a,'USER','contract.lifecycle_bundle.'||lower(recorded),'contract',proposal.contract_id::text,p_correlation_id,r,repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values(proposal.proposer_organization_id,'contract',proposal.contract_id::text,'ContractLifecycleBundle'||initcap(recorded)||'V1',p_correlation_id,r,'contract.lifecycle.decided:'||proposal.id::text);
 perform private.finish_contract_command(side,scope,p_idempotency_key,r);
 return r;
end$$;
revoke all on function public.decide_contract_lifecycle_bundle_v41(uuid,text,text,text,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.decide_contract_lifecycle_bundle_v41(uuid,text,text,text,text,uuid) to authenticated;

-- Les obligations pouvant maintenant exister, chaque suite est réservée au bon côté : le débiteur
-- prouve et corrige, le bénéficiaire accepte, refuse, renonce ou constate le manquement.
create or replace function public.record_contract_obligation_delivery_v41(p_obligation_id uuid,p_event_type text,p_evidence_hash text,p_reason text,p_idempotency_key text,p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare a uuid:=auth.uid(); o public.contract_obligation_definitions%rowtype; agreement public.contracts%rowtype; h text; cached jsonb; r jsonb; new_event_id bigint; org uuid; owes boolean; receives boolean;
begin
 select * into o from public.contract_obligation_definitions where id=p_obligation_id;
 select * into agreement from public.contracts where id=o.contract_id;
 if a is null or not found or not private.contract_party_access(agreement.id,a) then raise exception 'CONTRACT_OBLIGATION_EVENT_DENIED' using errcode='42501'; end if;
 if p_event_type is null or p_event_type not in('BECAME_DUE','EVIDENCE_SUBMITTED','ACCEPTED','REJECTED','WAIVED','BREACHED','CURED') or length(btrim(coalesce(p_reason,'')))<3
    or (p_event_type in('EVIDENCE_SUBMITTED','ACCEPTED','REJECTED','BREACHED','CURED') and coalesce(p_evidence_hash,'')!~'^[0-9a-f]{64}$')
 then raise exception 'INVALID_CONTRACT_OBLIGATION_EVENT' using errcode='22023'; end if;
 owes:=private.is_active_org_member(o.obligor_organization_id,a);
 receives:=private.is_active_org_member(o.beneficiary_organization_id,a);
 if owes=receives
    or (p_event_type in('EVIDENCE_SUBMITTED','CURED') and not owes)
    or (p_event_type in('ACCEPTED','REJECTED','WAIVED','BREACHED') and (not receives or private.contract_commitment_organization_v1(agreement.id,a) is distinct from o.beneficiary_organization_id))
 then raise exception 'CONTRACT_OBLIGATION_SIDE_DENIED' using errcode='42501'; end if;
 org:=case when owes then o.obligor_organization_id else o.beneficiary_organization_id end;
 h:=private.canonical_request_hash(jsonb_build_object('obligation',o.id,'event_type',p_event_type,'evidence_hash',p_evidence_hash,'reason',p_reason));
 cached:=private.begin_contract_command(agreement.client_organization_id,'contract.obligation.event.'||o.id::text,p_idempotency_key,h,a);
 if cached is not null then return cached; end if;
 insert into public.contract_obligation_events(contract_id,obligation_id,event_type,evidence_hash,reason,actor_user_id,correlation_id)
 values(agreement.id,o.id,p_event_type,p_evidence_hash,p_reason,a,p_correlation_id) returning id into new_event_id;
 r:=jsonb_build_object('outcome','CONTRACT_OBLIGATION_EVENT_RECORDED','event_id',new_event_id,'obligation_id',o.id,'event_type',p_event_type);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(org,a,'USER','contract.obligation.event_recorded','contract_obligation',o.id::text,p_correlation_id,jsonb_build_object('event_id',new_event_id,'event_type',p_event_type),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values(agreement.client_organization_id,'contract_obligation',o.id::text,'ContractObligationEventRecordedV1',p_correlation_id,r,p_idempotency_key);
 perform private.finish_contract_command(agreement.client_organization_id,'contract.obligation.event.'||o.id::text,p_idempotency_key,r);
 return r;
end$$;
