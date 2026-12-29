-- La base réservait chaque suite d'obligation au bon côté sans imposer d'ordre : un appel direct pouvait
-- constater un manquement après une réception acceptée, ou accepter sans preuve transmise.
-- Les transitions de l'écran (availableEvents) sont désormais tenues ici, sous verrou par obligation,
-- et une réception acceptée ou refusée porte l'empreinte de la dernière preuve transmise.
create or replace function public.record_contract_obligation_delivery_v41(p_obligation_id uuid,p_event_type text,p_evidence_hash text,p_reason text,p_idempotency_key text,p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare a uuid:=auth.uid(); o public.contract_obligation_definitions%rowtype; agreement public.contracts%rowtype; h text; cached jsonb; r jsonb; new_event_id bigint; org uuid; owes boolean; receives boolean; last_type text; last_hash text; state text;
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
 -- Une seule écriture à la fois par obligation : l'état lu plus bas ne change plus avant la validation.
 perform pg_advisory_xact_lock(hashtextextended('contract.obligation:'||o.id::text,0));
 -- Le rejeu rend sa première réponse avant tout contrôle d'ordre : l'état a pu avancer depuis.
 cached:=private.begin_contract_command(agreement.client_organization_id,'contract.obligation.event.'||o.id::text,p_idempotency_key,h,a);
 if cached is not null then return cached; end if;
 select event_type,evidence_hash into last_type,last_hash from public.contract_obligation_events where obligation_id=o.id order by id desc limit 1;
 state:=coalesce(last_type,'UPCOMING');
 -- ACCEPTED et WAIVED ferment l'obligation : aucune suite ne les accepte comme point de départ.
 -- Les parenthèses sont nécessaires : sans elles, PL/pgSQL clôt le « if » au premier « then » du « case ».
 if not (case p_event_type
    when 'BECAME_DUE' then state='UPCOMING'
    when 'EVIDENCE_SUBMITTED' then state in('UPCOMING','BECAME_DUE','REJECTED')
    when 'ACCEPTED' then state in('EVIDENCE_SUBMITTED','CURED')
    when 'REJECTED' then state in('EVIDENCE_SUBMITTED','CURED')
    when 'BREACHED' then state in('BECAME_DUE','REJECTED')
    when 'CURED' then state='BREACHED'
    when 'WAIVED' then state in('UPCOMING','BECAME_DUE','REJECTED','BREACHED')
   end)
 then raise exception 'CONTRACT_OBLIGATION_TRANSITION_DENIED' using errcode='55000'; end if;
 -- Depuis un état « en examen », le dernier événement est la dernière preuve transmise.
 if p_event_type in('ACCEPTED','REJECTED') and p_evidence_hash is distinct from last_hash
 then raise exception 'CONTRACT_OBLIGATION_EVIDENCE_CHANGED' using errcode='PT409'; end if;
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
