-- Plan de correction globale 2.5 : le sous-traitant est averti quand une facture Matricia échue le place
-- en restriction financière, et quand le paiement intégral la lève. Jusqu'ici l'événement Outbox
-- ProviderFinancialHoldAppliedV1 ou ProviderFinancialHoldReleasedV1 n'était que consigné.
-- La file de notifications existante garde les relances, les accusés et les préférences. Catégorie
-- BILLING_CRITICAL : notification obligatoire, dans l'application et par courriel.
begin;

insert into public.notification_template_versions(template_code,version,event_type,category_code,locale,subject_template,body_template,cta_path_template,priority,mandatory,channels,variable_keys,status,effective_from,content_hash)
select code,1,event,'BILLING_CRITICAL',locale,subject,body,cta,'CRITICAL',true,array['IN_APP','EMAIL'],variables,'ACTIVE','2026-12-16',private.canonical_request_hash(jsonb_build_object('template',code,'version',1,'locale',locale,'subject',subject,'body',body,'cta',cta))from(values
('PROVIDER_FINANCIAL_HOLD_APPLIED','ProviderFinancialHoldAppliedV1','fr-MA','Nouvelles opportunités suspendues : facture Matricia échue','Une facture Matricia est échue et son solde n''est pas réglé. Vous ne recevez plus de nouvelles opportunités. Vos missions, factures, paiements et litiges en cours restent accessibles. La restriction est levée automatiquement dès le paiement intégral.','/fr/sous-traitant/facturation/factures-matricia?organizationId={{organization_id}}',array['organization_id']),
('PROVIDER_FINANCIAL_HOLD_APPLIED','ProviderFinancialHoldAppliedV1','ar-MA','إيقاف الفرص الجديدة: فاتورة ماتريسيا مستحقة الأداء','توجد فاتورة لماتريسيا حلّ أجل أدائها ولم يُسدَّد رصيدها. لن تصلكم فرص جديدة، وتظل مهامكم وفواتيركم ومدفوعاتكم ونزاعاتكم الجارية متاحة. يُرفع التقييد تلقائيا بمجرد الأداء الكامل.','/ar/sous-traitant/facturation/factures-matricia?organizationId={{organization_id}}',array['organization_id']),
('PROVIDER_FINANCIAL_HOLD_RELEASED','ProviderFinancialHoldReleasedV1','fr-MA','Restriction levée : votre solde Matricia est réglé','Votre paiement est pris en compte et votre solde est réglé. Vous pouvez de nouveau recevoir de nouvelles opportunités.','/fr/sous-traitant/facturation/factures-matricia?organizationId={{organization_id}}',array['organization_id']),
('PROVIDER_FINANCIAL_HOLD_RELEASED','ProviderFinancialHoldReleasedV1','ar-MA','رُفع التقييد: تمت تسوية رصيدكم لدى ماتريسيا','تم احتساب أدائكم وتمت تسوية رصيدكم. يمكنكم من جديد تلقي فرص جديدة.','/ar/sous-traitant/facturation/factures-matricia?organizationId={{organization_id}}',array['organization_id'])
)x(code,event,locale,subject,body,cta,variables);

-- Appelée par le consommateur Outbox avec le rôle de service. Les destinataires sont les membres actifs
-- à l'adresse confirmée qui portent un rôle propriétaire, gestionnaire ou comptabilité du prestataire.
-- La clé de déduplication lie le message à la restriction : un rejeu de l'événement ne renvoie rien.
-- Quand une décision humaine de restriction reste en vigueur, la levée automatique n'est pas annoncée :
-- elle laisserait croire que le prestataire peut de nouveau recevoir des opportunités.
create function public.enqueue_provider_financial_hold_notifications_v1(p_hold_id uuid,p_event_type text,p_human_restriction_kept boolean default false,p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_hold private.provider_overdue_holds_v1%rowtype;v_template text;v_kind text;r record;v_count integer:=0;
begin
 if auth.role()is distinct from'service_role'then raise exception'PROVIDER_FINANCIAL_HOLD_NOTIFICATION_DENIED'using errcode='42501';end if;
 if p_event_type is null or p_event_type not in('ProviderFinancialHoldAppliedV1','ProviderFinancialHoldReleasedV1')then raise exception'PROVIDER_FINANCIAL_HOLD_EVENT_INVALID'using errcode='22023';end if;
 select * into v_hold from private.provider_overdue_holds_v1 where id=p_hold_id;
 if not found then raise exception'PROVIDER_FINANCIAL_HOLD_NOT_FOUND'using errcode='P0002';end if;
 if p_event_type='ProviderFinancialHoldReleasedV1'then
  if v_hold.released_at is null then raise exception'PROVIDER_FINANCIAL_HOLD_STATE_INVALID'using errcode='55000';end if;
  if coalesce(p_human_restriction_kept,false)then return jsonb_build_object('outcome','NOTIFICATION_SKIPPED_HUMAN_RESTRICTION_KEPT');end if;
  v_template:='PROVIDER_FINANCIAL_HOLD_RELEASED';v_kind:='released';
 else v_template:='PROVIDER_FINANCIAL_HOLD_APPLIED';v_kind:='applied';end if;
 for r in
  select om.user_id,case when up.preferred_locale='ar-MA'or u.raw_user_meta_data->>'locale'like'ar%'then'ar-MA'else'fr-MA'end locale
  from public.organization_memberships om
  join auth.users u on u.id=om.user_id and u.email_confirmed_at is not null
  left join public.user_profiles up on up.id=om.user_id
  where om.organization_id=v_hold.provider_organization_id and om.status='ACTIVE'
   and exists(select 1 from public.organization_member_roles mr where mr.membership_id=om.id and mr.revoked_at is null and mr.role_code in('PROVIDER_OWNER','PROVIDER_MANAGER','PROVIDER_ACCOUNTING'))
  order by om.user_id
 loop
  perform public.enqueue_notification(r.user_id,v_hold.provider_organization_id,v_template,p_event_type,r.locale,jsonb_build_object('organization_id',v_hold.provider_organization_id::text),'provider-financial-hold:'||v_kind||':'||v_hold.id::text,'provider_overdue_hold',v_hold.id::text,p_correlation_id);
  v_count:=v_count+1;
 end loop;
 if v_count=0 then return jsonb_build_object('outcome','NOTIFICATION_NO_RECIPIENT');end if;
 return jsonb_build_object('outcome','NOTIFICATION_ENQUEUED','recipients',v_count);
end$$;
revoke all on function public.enqueue_provider_financial_hold_notifications_v1(uuid,text,boolean,uuid)from public,anon,authenticated,service_role;
grant execute on function public.enqueue_provider_financial_hold_notifications_v1(uuid,text,boolean,uuid)to service_role;

commit;
