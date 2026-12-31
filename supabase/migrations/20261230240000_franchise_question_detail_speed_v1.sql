-- Opening one question of the franchise catalogue took 7 s, then failed. Same rights, same answer.
CREATE OR REPLACE FUNCTION public.franchise_question_detail(p_franchise_id uuid, p_question_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog'
AS $function$
declare result jsonb; question public.question_bank_questions%rowtype; version_id uuid;
begin
 if not public.franchise_catalog_scope(p_franchise_id)then raise exception 'FRANCHISE_CATALOG_SCOPE_DENIED'using errcode='42501';end if;
 -- One question, one version: each is read by its identifier. Joining the two tables made the access
 -- rule run on all 6 244 versions of the catalogue and the page ended on a timeout.
 select q.* into question from public.question_bank_questions q join public.franchises f on f.library_id=q.library_id where f.id=p_franchise_id and q.id=p_question_id;
 if question.id is null then raise exception 'FRANCHISE_CATALOG_SCOPE_DENIED'using errcode='42501';end if;
 version_id:=coalesce(question.current_draft_version_id,question.current_published_version_id);
 select jsonb_build_object('id',question.id,'libraryId',question.library_id,'key',question.question_key,'scope',question.scope,'identityStatus',question.status,'identityRowVersion',question.row_version,'versionId',v.id,'version',v.version,'versionStatus',v.status,'versionRowVersion',v.row_version,'payload',
 jsonb_build_object('label_fr',v.label_fr,'label_ar',v.label_ar,'help_fr',v.help_fr,'help_ar',v.help_ar,'why_we_ask_fr',v.why_we_ask_fr,'why_we_ask_ar',v.why_we_ask_ar,'answer_type',v.answer_type,'data_key',v.data_key,'required_by_default',v.required_by_default,'required_for_quote',v.required_for_quote,'required_for_publication',v.required_for_publication,'options',v.options,'validation_schema',v.validation_schema,'structured_schema',v.structured_schema,'visibility_rule',v.visibility_rule,'default_value',v.default_value,'prefill_source',v.prefill_source,'sensitivity',v.sensitivity,'nullable',v.nullable,'weight',v.weight,'maximum_score',v.maximum_score,'template_key',v.template_key,'source_service_id',v.source_service_id)||case when v.validity_interval is null then'{}'::jsonb else jsonb_build_object('validity_seconds',extract(epoch from v.validity_interval))end)into result
 from public.question_versions v where v.id=version_id;
 if result is null then raise exception 'FRANCHISE_CATALOG_SCOPE_DENIED'using errcode='42501';end if;
 return result;
end$function$;
