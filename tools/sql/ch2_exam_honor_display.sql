CREATE OR REPLACE FUNCTION public.yr_c2_exam_portal(p_action text, p_ref text DEFAULT ''::text, p_response jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare
 who uuid := auth.uid(); result jsonb; item jsonb; att private.yr_c2_final_attempts%rowtype;
 qno int; cid uuid; ready numeric; final numeric; place bigint; pic text; n int; student_name text; top_list jsonb;
begin
 if who is null then raise exception 'login required' using errcode='42501'; end if;
 select s.full_name,r.report into student_name,result
 from public.student_profiles s left join private.yr_c2_final_results r on r.student=s.user_id and r.released and r.code=s.student_code
 where s.user_id=who and s.grade_level='الصف الثالث الثانوي' and s.is_active and s.group_code ~ '^[NK]3-'
 and not exists(select 1 from private.student_account_reviews v where v.user_id=who and (v.status is distinct from 'approved' or v.access_scope is distinct from 'full'));
 if not found or result is null then return jsonb_build_object('unavailable',true); end if; if p_action='ping' then return jsonb_build_object('available',true); end if;
 if p_action='home' then
  select id into cid from public.assessment_cycles where cycle_code='CHAPTER2-2026-G3-01' and status='frozen';
  select rr.readiness_score,rr.score,rr.rk into ready,final,place from
  (select s.user_id,s.readiness_score,(s.metrics->>'snapshot_final_score')::numeric score,
    dense_rank() over(order by (s.metrics->>'snapshot_final_score')::numeric desc nulls last) rk
    from public.assessment_cycle_snapshots s where s.cycle_id=cid) rr where rr.user_id=who;
  select jsonb_agg(jsonb_build_object('place',(r.report->>'rank')::int,'name',s.full_name,'score',(r.report->>'adj')::numeric)
    order by (r.report->>'rank')::int,s.full_name,r.student) into top_list
    from private.yr_c2_final_results r join public.student_profiles s on s.user_id=r.student and s.student_code=r.code and s.is_active
    where r.released and (r.report->>'rank')::int<=10;
  return jsonb_build_object('name',student_name,'result',result,'leaders',top_list,'ready',ready,'final',final,'place',case when final is not null then place end,
    'completed',coalesce((select jsonb_agg(ref) from private.yr_c2_final_attempts where student=who),'[]'::jsonb));
 end if;
 if p_action='question' and p_ref ~ '^Q([1-9]|[1-4][0-9]|50)$' then
   qno:=substr(p_ref,2)::int;
   if qno<=40 and not coalesce((result->'wrong') @> jsonb_build_array(qno),false) then raise exception 'not assigned' using errcode='42501'; end if;
   select payload into strict item from private.yr_c2_final_content where ref=p_ref;
   select data into strict pic from private.yr_c2_final_assets where ref=p_ref;
   return item || jsonb_build_object('img',pic);
 end if;
 if p_action not in ('exercise','answer') or p_action is null or p_ref is null or p_ref !~ '^[A-KXTU][0-9]+(_[0-9]+)?$' then raise exception 'invalid request';end if;
 if not exists (select 1 from private.yr_c2_final_content q where q.ref like 'Q%' and (q.payload->'links') ? p_ref
    and (q.ref ~ '^Q(4[1-9]|50)$' or coalesce((result->'wrong') @> jsonb_build_array(substr(q.ref,2)::int),false))) then
    raise exception 'not assigned' using errcode='42501';
 end if;
 select payload into strict item from private.yr_c2_final_content where ref=p_ref;
 n:=jsonb_array_length(item->'ans');
 if p_action='answer' then
  if p_response is null or jsonb_typeof(p_response)<>'array' or jsonb_array_length(p_response)<>n or octet_length(p_response::text)>18000
  or exists(select 1 from jsonb_array_elements(p_response) v where jsonb_typeof(v)<>'string'
     or case when (item->>'essay')::boolean then length(btrim(v#>>'{}')) not between 2 and 2000 else v#>>'{}' not in ('أ','ب','ج','د') end)
   then raise exception 'incomplete';end if;
  insert into private.yr_c2_final_attempts(student,ref,response,correct)
   values(who,p_ref,p_response,case when not (item->>'essay')::boolean then p_response=item->'ans' end)
   on conflict(student,ref) do nothing;
 end if;
 select * into att from private.yr_c2_final_attempts where student=who and ref=p_ref;
 if att.student is null then item:=item-'ans'-'notes'; else item:=item||jsonb_build_object('response',att.response,'correct',att.correct); end if;
 if p_action='exercise' then
  select data into pic from private.yr_c2_final_assets where ref=p_ref;
  item:=item||jsonb_build_object('img',pic);
 end if;
 return item||jsonb_build_object('parts',n);
end
$function$
;
REVOKE ALL ON FUNCTION public.yr_c2_exam_portal(text,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.yr_c2_exam_portal(text,text,jsonb) TO authenticated, service_role;
