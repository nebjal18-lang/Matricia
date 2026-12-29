-- Les suites d'un contrat (proposition de conditions, réponse, suivi d'une obligation) sont annoncées à la
-- partie concernée. Jusqu'ici les événements Outbox ContractLifecycleBundle* et
-- ContractObligationEventRecordedV1 n'étaient que consignés : l'autre partie n'apprenait qu'une réponse
-- était attendue qu'en ouvrant le contrat.
-- Aucun contenu contractuel (clause, motif, obligation, preuve, montant) ne figure dans le message : un
-- lien mène au contrat, où la lecture reste soumise aux droits.
-- Catégorie MISSION : dans l'application, et par courriel selon le consentement et les préférences.
begin;

insert into public.notification_template_versions(template_code,version,event_type,category_code,locale,subject_template,body_template,cta_path_template,priority,mandatory,channels,variable_keys,status,effective_from,content_hash)
select code,1,event,'MISSION',locale,subject,body,cta,priority,false,array['IN_APP','EMAIL'],array['space','contract_id','organization_id'],'ACTIVE','2026-12-28',private.canonical_request_hash(jsonb_build_object('template',code,'version',1,'locale',locale,'subject',subject,'body',body,'cta',cta))
from(select x.*,'/'||left(x.locale,2)||'/{{space}}/contrats/{{contract_id}}/conditions?organizationId={{organization_id}}' as cta from(values
('CONTRACT_CONDITIONS_PROPOSED','ContractLifecycleBundleProposedV1','IMPORTANT','fr-MA','Conditions de contrat à examiner : votre réponse est attendue','L’autre partie vous propose les conditions et obligations d’un contrat. Rien n’engage votre organisation sans votre accord. Ouvrez le contrat pour accepter ou refuser.'),
('CONTRACT_CONDITIONS_PROPOSED','ContractLifecycleBundleProposedV1','IMPORTANT','ar-MA','شروط عقد في انتظار ردّكم','يقترح عليكم الطرف الآخر شروط أحد العقود والتزاماته. لا يُلزم مؤسستكم شيء دون موافقتكم. افتحوا العقد للقبول أو الرفض.'),
('CONTRACT_CONDITIONS_ACCEPTED','ContractLifecycleBundleAcceptedV1','NORMAL','fr-MA','Vos conditions de contrat ont été acceptées','L’autre partie a accepté les conditions que vous avez proposées. Ouvrez le contrat pour consulter les obligations de chacun et leur suivi.'),
('CONTRACT_CONDITIONS_ACCEPTED','ContractLifecycleBundleAcceptedV1','NORMAL','ar-MA','تم قبول شروط العقد','قبل الطرف الآخر الشروط التي اقترحتموها. افتحوا العقد للاطلاع على التزامات كل طرف ومتابعتها.'),
('CONTRACT_CONDITIONS_REJECTED','ContractLifecycleBundleRejectedV1','IMPORTANT','fr-MA','Vos conditions de contrat ont été refusées','L’autre partie a refusé les conditions que vous avez proposées. Ouvrez le contrat pour lire sa réponse, puis proposez une nouvelle version si vous le souhaitez.'),
('CONTRACT_CONDITIONS_REJECTED','ContractLifecycleBundleRejectedV1','IMPORTANT','ar-MA','تم رفض شروط العقد','رفض الطرف الآخر الشروط التي اقترحتموها. افتحوا العقد للاطلاع على ردّه، ثم اقترحوا صيغة جديدة إن رغبتم.'),
('CONTRACT_CONDITIONS_WITHDRAWN','ContractLifecycleBundleWithdrawnV1','NORMAL','fr-MA','Proposition de conditions retirée','La proposition de conditions de contrat qui vous était soumise a été retirée. Aucune réponse n’est plus attendue de votre part.'),
('CONTRACT_CONDITIONS_WITHDRAWN','ContractLifecycleBundleWithdrawnV1','NORMAL','ar-MA','تم سحب اقتراح الشروط','سُحب اقتراح شروط العقد الذي عُرض عليكم. لم يعد مطلوبا منكم أي رد.'),
('CONTRACT_OBLIGATION_ACTION_AWAITED','ContractObligationEventRecordedV1','IMPORTANT','fr-MA','Obligation de contrat : une action de votre part est attendue','Le suivi d’une obligation d’un de vos contrats attend une action de votre organisation. Ouvrez le contrat pour voir laquelle.'),
('CONTRACT_OBLIGATION_ACTION_AWAITED','ContractObligationEventRecordedV1','IMPORTANT','ar-MA','التزام تعاقدي: مطلوب إجراء منكم','تتطلب متابعة أحد التزامات عقودكم إجراءً من مؤسستكم. افتحوا العقد لمعرفة الإجراء المطلوب.'),
('CONTRACT_OBLIGATION_REVIEW_AWAITED','ContractObligationEventRecordedV1','IMPORTANT','fr-MA','Obligation de contrat : votre vérification est attendue','L’autre partie a transmis un élément à vérifier sur une obligation d’un de vos contrats. Ouvrez le contrat pour l’examiner et répondre.'),
('CONTRACT_OBLIGATION_REVIEW_AWAITED','ContractObligationEventRecordedV1','IMPORTANT','ar-MA','التزام تعاقدي: مطلوب تحققكم','قدّم الطرف الآخر عنصرا يتطلب التحقق بشأن أحد التزامات عقودكم. افتحوا العقد لفحصه والرد عليه.'),
('CONTRACT_OBLIGATION_UPDATED','ContractObligationEventRecordedV1','NORMAL','fr-MA','Suivi d’une obligation de contrat mis à jour','L’autre partie a mis à jour le suivi d’une obligation d’un de vos contrats. Ouvrez le contrat pour consulter le résultat.'),
('CONTRACT_OBLIGATION_UPDATED','ContractObligationEventRecordedV1','NORMAL','ar-MA','تم تحديث متابعة التزام تعاقدي','حدّث الطرف الآخر متابعة أحد التزامات عقودكم. افتحوا العقد للاطلاع على النتيجة.')
)x(code,event,priority,locale,subject,body))y;

-- Destinataires : les personnes qui peuvent engager la partie visée sur ce contrat (mêmes rôles que pour
-- proposer ou trancher), à l'adresse confirmée, hors auteur de l'action. La clé de déduplication lie le
-- message à la proposition ou à l'étape : un rejeu de l'événement ne renvoie rien.
create function private.enqueue_contract_party_notifications_v1(p_contract_id uuid,p_organization_id uuid,p_actor_user_id uuid,p_template_code text,p_event_type text,p_deduplication_key text,p_source_type text,p_source_id text,p_correlation_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare r record;v_count integer:=0;
begin
 for r in
  select om.user_id,
   case when up.preferred_locale='ar-MA'or u.raw_user_meta_data->>'locale'like'ar%'then'ar-MA'else'fr-MA'end locale,
   case when p_organization_id=c.client_organization_id then'client'else'sous-traitant'end space
  from public.contracts c
  join public.organization_memberships om on om.organization_id=p_organization_id and om.status='ACTIVE'
  join auth.users u on u.id=om.user_id and u.email_confirmed_at is not null
  left join public.user_profiles up on up.id=om.user_id
  where c.id=p_contract_id and om.user_id is distinct from p_actor_user_id
   and private.contract_commitment_organization_v1(c.id,om.user_id)=p_organization_id
  order by om.user_id
 loop
  perform public.enqueue_notification(r.user_id,p_organization_id,p_template_code,p_event_type,r.locale,jsonb_build_object('space',r.space,'contract_id',p_contract_id::text,'organization_id',p_organization_id::text),p_deduplication_key,p_source_type,p_source_id,p_correlation_id);
  v_count:=v_count+1;
 end loop;
 if v_count=0 then return jsonb_build_object('outcome','NOTIFICATION_NO_RECIPIENT');end if;
 return jsonb_build_object('outcome','NOTIFICATION_ENQUEUED','recipients',v_count);
end$$;
revoke all on function private.enqueue_contract_party_notifications_v1(uuid,uuid,uuid,text,text,text,text,text,uuid)from public,anon,authenticated,service_role;

-- Proposition : à l'autre partie, sauf si la réponse est déjà donnée. Acceptation ou refus : à l'auteur de la
-- proposition. Retrait : à la partie qui devait répondre.
create function public.enqueue_contract_conditions_notifications_v1(p_proposal_id uuid,p_event_type text,p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare v_proposal public.contract_lifecycle_proposals%rowtype;v_contract public.contracts%rowtype;v_kind text;v_decision text;v_target uuid;
begin
 if auth.role()is distinct from'service_role'then raise exception'CONTRACT_NOTIFICATION_DENIED'using errcode='42501';end if;
 v_kind:=case p_event_type when'ContractLifecycleBundleProposedV1'then'PROPOSED'when'ContractLifecycleBundleAcceptedV1'then'ACCEPTED'when'ContractLifecycleBundleRejectedV1'then'REJECTED'when'ContractLifecycleBundleWithdrawnV1'then'WITHDRAWN'end;
 if v_kind is null then raise exception'CONTRACT_NOTIFICATION_EVENT_INVALID'using errcode='22023';end if;
 select * into v_proposal from public.contract_lifecycle_proposals where id=p_proposal_id;
 if not found then raise exception'CONTRACT_NOTIFICATION_SOURCE_NOT_FOUND'using errcode='P0002';end if;
 select decision into v_decision from public.contract_lifecycle_proposal_decisions where proposal_id=v_proposal.id;
 if v_kind='PROPOSED'then
  if v_decision is not null then return jsonb_build_object('outcome','NOTIFICATION_SKIPPED_ALREADY_DECIDED');end if;
 elsif v_decision is distinct from v_kind then raise exception'CONTRACT_NOTIFICATION_STATE_INVALID'using errcode='55000';end if;
 select * into v_contract from public.contracts where id=v_proposal.contract_id;
 v_target:=case when v_kind in('ACCEPTED','REJECTED')then v_proposal.proposer_organization_id
  when v_proposal.proposer_organization_id=v_contract.client_organization_id then v_contract.provider_organization_id
  else v_contract.client_organization_id end;
 -- L'auteur d'une décision n'est jamais du côté destinataire : la règle des rôles suffit à l'écarter.
 return private.enqueue_contract_party_notifications_v1(v_contract.id,v_target,null,'CONTRACT_CONDITIONS_'||v_kind,p_event_type,'contract-conditions:'||lower(v_kind)||':'||v_proposal.id::text,'contract_lifecycle_proposal',v_proposal.id::text,p_correlation_id);
end$$;

-- Preuve ou correction : au bénéficiaire, qui doit vérifier. Échéance, refus ou manquement : au débiteur, qui
-- doit agir. Acceptation ou renonciation : au débiteur, pour information.
create function public.enqueue_contract_obligation_notifications_v1(p_event_id bigint,p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare v_event public.contract_obligation_events%rowtype;v_obligation public.contract_obligation_definitions%rowtype;v_kind text;
begin
 if auth.role()is distinct from'service_role'then raise exception'CONTRACT_NOTIFICATION_DENIED'using errcode='42501';end if;
 select * into v_event from public.contract_obligation_events where id=p_event_id;
 if not found then raise exception'CONTRACT_NOTIFICATION_SOURCE_NOT_FOUND'using errcode='P0002';end if;
 select * into v_obligation from public.contract_obligation_definitions where id=v_event.obligation_id;
 v_kind:=case when v_event.event_type in('EVIDENCE_SUBMITTED','CURED')then'REVIEW_AWAITED'when v_event.event_type in('BECAME_DUE','REJECTED','BREACHED')then'ACTION_AWAITED'else'UPDATED'end;
 return private.enqueue_contract_party_notifications_v1(v_event.contract_id,case when v_kind='REVIEW_AWAITED'then v_obligation.beneficiary_organization_id else v_obligation.obligor_organization_id end,v_event.actor_user_id,'CONTRACT_OBLIGATION_'||v_kind,'ContractObligationEventRecordedV1','contract-obligation:'||v_event.id::text,'contract_obligation_event',v_event.id::text,p_correlation_id);
end$$;

revoke all on function public.enqueue_contract_conditions_notifications_v1(uuid,text,uuid),public.enqueue_contract_obligation_notifications_v1(bigint,uuid)from public,anon,authenticated,service_role;
grant execute on function public.enqueue_contract_conditions_notifications_v1(uuid,text,uuid),public.enqueue_contract_obligation_notifications_v1(bigint,uuid)to service_role;

commit;
