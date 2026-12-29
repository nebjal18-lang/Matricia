begin;
set local search_path=public,extensions;
select plan(7);

select is((select count(*)::integer from private.catalog_baseline_translations_ar),13784,'the baseline Arabic bundle holds every translated catalogue unit');
select is((select jsonb_object_agg(kind,n order by kind) from (select kind,count(*)::integer n from private.catalog_baseline_translations_ar group by kind) t),
  '{"CATEGORY_DESCRIPTION":40,"CATEGORY_NAME":40,"LIBRARY_DESCRIPTION":10,"LIBRARY_NAME":10,"QUESTIONNAIRE_DESCRIPTION":1,"QUESTIONNAIRE_TITLE_AR":220,"QUESTIONNAIRE_TITLE_FR":220,"QUESTION_HELP":6000,"QUESTION_LABEL":6000,"SECTION":83,"SERVICE_DELIVERABLES":200,"SERVICE_DESCRIPTION":200,"SERVICE_NAME":200,"SERVICE_PROOF":200,"SERVICE_UNIT":200,"SUBCATEGORY_DESCRIPTION":80,"SUBCATEGORY_NAME":80}'::jsonb,
  'all 10 libraries, 40 categories, 80 subcategories, 200 services, 220 questionnaires, 83 sections and 6000 questions are covered');
select ok(not exists(select 1 from private.catalog_baseline_translations_ar where kind<>'QUESTIONNAIRE_TITLE_FR' and (value_ar !~ '[\u0600-\u06FF]' or value_ar ~ '\{[A-Z]+\}')),'every Arabic value contains Arabic script and no unresolved template');
select ok(not exists(select 1 from private.catalog_baseline_translations_ar where kind='QUESTIONNAIRE_TITLE_FR' and (value_ar ~ '[\u0600-\u06FF]' or value_ar ~ '_')),'French questionnaire titles are readable French, not technical codes');
select is(private.catalog_baseline_ar('SERVICE_NAME','NO-SUCH-SERVICE','Repli'),'Repli'::text,'a key outside the baseline keeps its fallback');
select ok(not has_table_privilege('authenticated','private.catalog_baseline_translations_ar','SELECT') and not has_table_privilege('anon','private.catalog_baseline_translations_ar','SELECT') and not has_table_privilege('service_role','private.catalog_baseline_translations_ar','SELECT'),'the translation bundle is not exposed to API roles');
select ok(not has_function_privilege('authenticated','private.fill_catalog_baseline_arabic_drafts()','EXECUTE') and not has_function_privilege('anon','private.fill_catalog_baseline_arabic_drafts()','EXECUTE') and not has_function_privilege('authenticated','private.catalog_baseline_ar(text,text,text)','EXECUTE'),'the fill and lookup functions are not callable by API roles');

select * from finish();
rollback;
