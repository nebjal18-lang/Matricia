-- La décision de la finance sur le statut TVA d'un sous-traitant (validation, refus, clôture d'une
-- exonération) lui est annoncée. Jusqu'ici les événements Outbox ProviderVatStatusDecidedV1 et
-- ProviderVatExemptionEndedV1 n'étaient que consignés : il ne l'apprenait qu'en ouvrant son écran.
-- Ni motif ni référence de validation dans le message : un lien mène à l'écran Statut TVA, où la lecture
-- reste soumise aux droits.
-- Catégorie PROVIDER_BILLING : dans l'application, et par courriel selon le consentement et les préférences.
begin;

insert into public.notification_template_versions(template_code,version,event_type,category_code,locale,subject_template,body_template,cta_path_template,priority,mandatory,channels,variable_keys,status,effective_from,content_hash)
select code,1,event,'PROVIDER_BILLING',locale,subject,body,cta,priority,false,array['IN_APP','EMAIL'],variables,'ACTIVE','2026-12-28',private.canonical_request_hash(jsonb_build_object('template',code,'version',1,'locale',locale,'subject',subject,'body',body,'cta',cta))
from(select x.*,'/'||left(x.locale,2)||'/sous-traitant/statut-tva?organizationId={{organization_id}}' as cta from(values
('PROVIDER_VAT_STATUS_VALIDATED','ProviderVatStatusDecidedV1','NORMAL','fr-MA','Votre statut TVA est validé','La finance Matricia a validé votre déclaration de statut TVA. Ouvrez l’écran Statut TVA pour voir le régime appliqué à vos devis et sa date d’effet.',array['organization_id']),
('PROVIDER_VAT_STATUS_VALIDATED','ProviderVatStatusDecidedV1','NORMAL','ar-MA','تمت المصادقة على وضعيتكم إزاء الضريبة على القيمة المضافة','صادقت مالية ماتريسيا على تصريحكم بوضعيتكم إزاء الضريبة على القيمة المضافة. افتحوا شاشة وضعية الضريبة لمعرفة النظام المطبق على عروض أسعاركم وتاريخ بدء مفعوله.',array['organization_id']),
('PROVIDER_VAT_STATUS_REJECTED','ProviderVatStatusDecidedV1','IMPORTANT','fr-MA','Votre déclaration de statut TVA est refusée','La finance Matricia a refusé votre déclaration de statut TVA. Ouvrez l’écran Statut TVA pour lire le motif et transmettre une nouvelle déclaration.',array['organization_id']),
('PROVIDER_VAT_STATUS_REJECTED','ProviderVatStatusDecidedV1','IMPORTANT','ar-MA','تم رفض تصريحكم بوضعية الضريبة على القيمة المضافة','رفضت مالية ماتريسيا تصريحكم بوضعيتكم إزاء الضريبة على القيمة المضافة. افتحوا شاشة وضعية الضريبة للاطلاع على السبب وإرسال تصريح جديد.',array['organization_id']),
('PROVIDER_VAT_EXEMPTION_ENDED','ProviderVatExemptionEndedV1','IMPORTANT','fr-MA','Fin de votre exonération de TVA','La finance Matricia a mis fin à votre exonération de TVA. Dernier jour exonéré : {{ends_on}}. Ouvrez l’écran Statut TVA pour lire le motif et déclarer votre nouvelle situation.',array['organization_id','ends_on']),
('PROVIDER_VAT_EXEMPTION_ENDED','ProviderVatExemptionEndedV1','IMPORTANT','ar-MA','انتهاء إعفائكم من الضريبة على القيمة المضافة','أنهت مالية ماتريسيا إعفاءكم من الضريبة على القيمة المضافة. آخر يوم معفى: {{ends_on}}. افتحوا شاشة وضعية الضريبة للاطلاع على السبب والتصريح بوضعيتكم الجديدة.',array['organization_id','ends_on'])
)x(code,event,priority,locale,subject,body,variables))y;

-- Appelée par le consommateur Outbox avec le rôle de service. Les destinataires viennent de la déclaration,
-- jamais de l'événement : membres actifs du seul sous-traitant déclarant, à l'adresse confirmée, avec un
-- rôle qui permet de déclarer (propriétaire, gestionnaire, comptabilité). La clé de déduplication lie le
-- message à la déclaration : un rejeu de l'événement ne renvoie rien.
create function public.enqueue_provider_vat_status_notifications_v1(p_declaration_id uuid,p_event_type text,p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,extensions as $$
declare v_organization uuid;v_decision text;v_ends_on date;v_template text;v_kind text;v_variables jsonb;r record;v_count integer:=0;
begin
 if auth.role()is distinct from'service_role'then raise exception'VAT_STATUS_NOTIFICATION_DENIED'using errcode='42501';end if;
 if p_event_type is null or p_event_type not in('ProviderVatStatusDecidedV1','ProviderVatExemptionEndedV1')then raise exception'VAT_STATUS_NOTIFICATION_EVENT_INVALID'using errcode='22023';end if;
 select provider_organization_id into v_organization from public.provider_vat_status_declarations where id=p_declaration_id;
 if not found then raise exception'VAT_STATUS_NOTIFICATION_SOURCE_NOT_FOUND'using errcode='P0002';end if;
 v_variables:=jsonb_build_object('organization_id',v_organization::text);
 if p_event_type='ProviderVatStatusDecidedV1'then
  select decision into v_decision from public.provider_vat_status_decisions where declaration_id=p_declaration_id;
  if v_decision is null then raise exception'VAT_STATUS_NOTIFICATION_STATE_INVALID'using errcode='55000';end if;
  v_template:='PROVIDER_VAT_STATUS_'||v_decision;v_kind:='decided';
 else
  select ends_on into v_ends_on from public.provider_vat_status_endings where declaration_id=p_declaration_id;
  if v_ends_on is null then raise exception'VAT_STATUS_NOTIFICATION_STATE_INVALID'using errcode='55000';end if;
  v_template:='PROVIDER_VAT_EXEMPTION_ENDED';v_kind:='ended';
  v_variables:=v_variables||jsonb_build_object('ends_on',to_char(v_ends_on,'DD/MM/YYYY'));
 end if;
 for r in
  select om.user_id,case when up.preferred_locale='ar-MA'or u.raw_user_meta_data->>'locale'like'ar%'then'ar-MA'else'fr-MA'end locale
  from public.organization_memberships om
  join auth.users u on u.id=om.user_id and u.email_confirmed_at is not null
  left join public.user_profiles up on up.id=om.user_id
  where om.organization_id=v_organization and om.status='ACTIVE'
   and exists(select 1 from public.organization_member_roles mr where mr.membership_id=om.id and mr.revoked_at is null and mr.role_code in('PROVIDER_OWNER','PROVIDER_MANAGER','PROVIDER_ACCOUNTING'))
  order by om.user_id
 loop
  perform public.enqueue_notification(r.user_id,v_organization,v_template,p_event_type,r.locale,v_variables,'provider-vat-status:'||v_kind||':'||p_declaration_id::text,'provider_vat_status',p_declaration_id::text,p_correlation_id);
  v_count:=v_count+1;
 end loop;
 if v_count=0 then return jsonb_build_object('outcome','NOTIFICATION_NO_RECIPIENT');end if;
 return jsonb_build_object('outcome','NOTIFICATION_ENQUEUED','recipients',v_count);
end$$;
revoke all on function public.enqueue_provider_vat_status_notifications_v1(uuid,text,uuid)from public,anon,authenticated,service_role;
grant execute on function public.enqueue_provider_vat_status_notifications_v1(uuid,text,uuid)to service_role;

commit;
