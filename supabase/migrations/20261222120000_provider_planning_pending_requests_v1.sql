-- The provider calendar shows a client request only while its reply deadline still matters: before the
-- provider answers, then until the quote is sent. Once the quote is submitted, decided, withdrawn or
-- expired, the request leaves the calendar; a submitted quote keeps its own validity date there.
begin;
do $patch$declare src text;needle text:='rp.status in(''INVITED'',''VIEWED'',''ACCEPTED'')and r.deadline>=p_from';begin
 src:=pg_get_functiondef('public.get_my_provider_planning_v1(uuid,timestamptz,timestamptz,date,date,integer,integer)'::regprocedure);
 if position(needle in src)=0 then raise exception'PROVIDER_PLANNING_SOURCE_DRIFT';end if;
 src:=replace(src,needle,'(rp.status in(''INVITED'',''VIEWED'')or(rp.status=''ACCEPTED''and not exists(select 1 from public.quotes sent where sent.rfq_id=rp.rfq_id and sent.provider_organization_id=rp.provider_organization_id and sent.status not in(''DRAFT'',''REVISED'',''REVISION_REQUESTED''))))and r.deadline>=p_from');
 execute src;
end$patch$;
notify pgrst,'reload schema';
commit;
