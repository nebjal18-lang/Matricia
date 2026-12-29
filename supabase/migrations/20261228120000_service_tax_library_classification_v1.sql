-- Classement fiscal d'une bibliothèque entière : une personne de la finance propose la catégorie,
-- une autre approuve l'ensemble. Chaque service passe par les mêmes commandes, donc les mêmes
-- contrôles (rôle, double validation, règle de TVA validée), qu'un classement un par un.

create function private.library_service_tax_unclassified_v1(p_library_id uuid,p_environment text)
returns table(service_version_id uuid) language sql stable security definer set search_path=pg_catalog,public as $$
 select s.current_published_version_id from public.catalog_services s
 where s.library_id=p_library_id and s.status<>'ARCHIVED' and s.current_published_version_id is not null
  and not exists(select 1 from public.service_tax_category_mappings m
    where m.environment=p_environment and m.service_version_id=s.current_published_version_id and m.country_code='MA' and m.currency='MAD'
      and not exists(select 1 from public.service_tax_mapping_supersessions x where x.mapping_id=m.id))
  and not exists(select 1 from public.service_tax_mapping_proposals p
    where p.environment=p_environment and p.service_version_id=s.current_published_version_id and p.country_code='MA' and p.currency='MAD'
      and not exists(select 1 from public.service_tax_mapping_decisions d where d.proposal_id=p.id))
$$;

create function private.library_service_tax_pending_v1(p_library_id uuid,p_environment text)
returns table(proposal_id uuid,content_hash text,category_code text,service_code text,name_fr text,name_ar text,created_by uuid)
language sql stable security definer set search_path=pg_catalog,public as $$
 select p.id,p.content_hash,p.category_code,p.service_snapshot->>'code',p.service_snapshot->>'name_fr',p.service_snapshot->>'name_ar',p.created_by
 from public.service_tax_mapping_proposals p
 where p.library_id=p_library_id and p.environment=p_environment and p.country_code='MA' and p.currency='MAD'
   and not exists(select 1 from public.service_tax_mapping_decisions d where d.proposal_id=p.id)
$$;

-- Empreinte de ce que la personne connectée peut trancher : elle approuve exactement la liste affichée.
create function private.library_service_tax_digest_v1(p_library_id uuid,p_environment text,p_actor uuid)
returns text language sql stable security definer set search_path=pg_catalog,public,private as $$
 select private.canonical_request_hash(coalesce(jsonb_agg(jsonb_build_array(x.proposal_id,x.content_hash) order by x.proposal_id),'[]'::jsonb))
 from private.library_service_tax_pending_v1(p_library_id,p_environment) x where x.created_by<>p_actor
$$;
revoke all on function private.library_service_tax_unclassified_v1(uuid,text),private.library_service_tax_pending_v1(uuid,text),private.library_service_tax_digest_v1(uuid,text,uuid) from public,anon,authenticated,service_role;

create function public.get_library_service_tax_batch_v1(p_library_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare env text; libraries jsonb; categories jsonb;
begin
 if not coalesce(private.service_tax_mapping_reviewer_v1(),false) then raise exception 'SERVICE_TAX_FINANCE_AAL2_REQUIRED' using errcode='42501'; end if;
 env:=private.service_tax_mapping_environment_v1();
 select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'code',l.code,'name_fr',v.name_fr,'name_ar',v.name_ar) order by v.sort_order,l.code),'[]') into libraries
 from public.catalog_libraries l join public.catalog_library_versions v on v.id=l.current_published_version_id where l.status='PUBLISHED';
 select coalesce(jsonb_agg(jsonb_build_object('code',code,'name_fr',name_fr,'name_ar',name_ar) order by code),'[]') into categories
 from public.tax_categories where status='ACTIVE' and category_kind='SERVICE';
 return jsonb_build_object('libraries',libraries,'categories',categories,
  'unclassified',(select count(*) from private.library_service_tax_unclassified_v1(p_library_id,env)),
  'pending',coalesce((select jsonb_agg(jsonb_build_object('proposal_id',x.proposal_id,'service_code',x.service_code,'name_fr',x.name_fr,'name_ar',x.name_ar,'category_code',x.category_code,'mine',x.created_by=auth.uid()) order by x.service_code)
    from private.library_service_tax_pending_v1(p_library_id,env) x),'[]'),
  'digest',private.library_service_tax_digest_v1(p_library_id,env,auth.uid()));
end$$;

create function public.propose_library_service_tax_category_v1(p_library_id uuid,p_category_code text,p_valid_from date,p_development_only boolean,p_reason text,p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare env text; item record; proposed integer:=0;
begin
 if not coalesce(private.service_tax_mapping_reviewer_v1(),false) then raise exception 'SERVICE_TAX_FINANCE_AAL2_REQUIRED' using errcode='42501'; end if;
 if p_library_id is null or p_idempotency_key is null then raise exception 'INVALID_SERVICE_TAX_SCOPE' using errcode='22023'; end if;
 env:=private.service_tax_mapping_environment_v1();
 perform pg_advisory_xact_lock(hashtextextended('service-tax-library:'||env||':'||p_library_id::text,0));
 for item in select u.service_version_id from private.library_service_tax_unclassified_v1(p_library_id,env) u order by u.service_version_id loop
  perform public.propose_service_tax_category_mapping_v1(item.service_version_id,
   private.service_tax_mapping_source_v1(item.service_version_id)->>'content_hash',
   private.service_tax_mapping_scope_hash_v1(env,item.service_version_id,'MA','MAD'),
   'MA','MAD'::character(3),p_category_code,p_valid_from,null,p_development_only,'{}'::uuid[],p_reason,
   md5(p_idempotency_key::text||item.service_version_id::text)::uuid);
  proposed:=proposed+1;
 end loop;
 return jsonb_build_object('outcome','SERVICE_TAX_LIBRARY_PROPOSED','proposed',proposed);
end$$;

create function public.decide_library_service_tax_category_v1(p_library_id uuid,p_expected_digest text,p_approve boolean,p_approval_reference text,p_reason text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare env text; item record; decided integer:=0;
begin
 if not coalesce(private.service_tax_mapping_reviewer_v1(),false) then raise exception 'SERVICE_TAX_FINANCE_AAL2_REQUIRED' using errcode='42501'; end if;
 env:=private.service_tax_mapping_environment_v1();
 perform pg_advisory_xact_lock(hashtextextended('service-tax-library:'||env||':'||p_library_id::text,0));
 if private.library_service_tax_digest_v1(p_library_id,env,auth.uid()) is distinct from p_expected_digest then raise exception 'SERVICE_TAX_PROPOSAL_CHANGED' using errcode='PT409'; end if;
 for item in select x.proposal_id,x.content_hash from private.library_service_tax_pending_v1(p_library_id,env) x where x.created_by<>auth.uid() order by x.proposal_id loop
  perform public.decide_service_tax_category_mapping_v1(item.proposal_id,item.content_hash,p_approve,p_approval_reference,p_reason);
  decided:=decided+1;
 end loop;
 if decided=0 then raise exception 'FOUR_EYES_REQUIRED' using errcode='42501'; end if;
 return jsonb_build_object('outcome','SERVICE_TAX_LIBRARY_DECIDED','decided',decided);
end$$;

revoke all on function public.get_library_service_tax_batch_v1(uuid),public.propose_library_service_tax_category_v1(uuid,text,date,boolean,text,uuid),public.decide_library_service_tax_category_v1(uuid,text,boolean,text,text) from public,anon,authenticated,service_role;
grant execute on function public.get_library_service_tax_batch_v1(uuid),public.propose_library_service_tax_category_v1(uuid,text,date,boolean,text,uuid),public.decide_library_service_tax_category_v1(uuid,text,boolean,text,text) to authenticated;
