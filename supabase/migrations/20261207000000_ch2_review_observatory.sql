-- Owner-only read API. No student records are changed.
create function private.ch2_review_observatory()
returns jsonb language plpgsql stable security definer set search_path = ''
as $body$
declare result jsonb;
begin
  if auth.uid() is null
     or coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin'
     or not exists (select 1 from public.admin_profiles a
       where a.user_id=auth.uid() and a.is_active and a.is_owner) then
    raise exception 'Owner access required' using errcode='42501';
  end if;
  with roster as (
    select user_id, student_code, full_name, coalesce(nullif(group_code,''),'غير مصنف') as group_code
    from public.student_profiles where is_active
      and grade_level in ('الصف الثالث الثانوي','3 ثانوي')
      and group_code is distinct from 'DEMO3'
  ), workshops as (
    select c.slug,c.published_at,k.idea_count,k.keys,
       (select count(*) from jsonb_object_keys(k.keys)) as points
    from public.ch2_review_published_content c join private.ch2_review_answer_keys k using(slug)
  ), attempts as (
    select p.owner_id,p.slug,p.submitted,p.first_score,p.mastered_score,p.total_points,p.updated_at,
       (select count(*) from jsonb_object_keys(p.state->'choices')) as answered,
       case when p.submitted then
         (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'status',
             case when p.state->'choices'->>q.id=q.answer then 'correct'
                  when p.state->'corrected'->>q.id=q.answer then 'repaired'
                  when p.state->'choices'->>q.id is null then 'blank' else 'wrong' end,
             'initial_blank',p.state->'choices'->>q.id is null) order by q.id),'[]'::jsonb)
          from jsonb_each_text(w.keys) q(id,answer))
       else '[]'::jsonb end as questions
    from public.ch2_review_progress p join roster s on s.user_id=p.owner_id
    join workshops w on w.slug=p.slug
  )
  select jsonb_build_object(
    'as_of',now(),
    'students',coalesce((select jsonb_agg(jsonb_build_object('id',student_code,'name',full_name,'group',group_code) order by full_name,student_code) from roster),'[]'::jsonb),
    'workshops',coalesce((select jsonb_agg(jsonb_build_object('slug',slug,'published_at',published_at,'ideas',idea_count,'points',points) order by published_at,slug) from workshops),'[]'::jsonb),
    'attempts',coalesce((select jsonb_agg(jsonb_build_object('student',s.student_code,'slug',p.slug,'submitted',p.submitted,'first',p.first_score,'mastered',p.mastered_score,'points',p.total_points,'updated_at',p.updated_at,'answered',p.answered,'questions',p.questions) order by s.student_code,p.slug) from attempts p join roster s on s.user_id=p.owner_id),'[]'::jsonb)
  ) into result;
  return result;
end
$body$;
revoke all on function private.ch2_review_observatory() from public,anon,authenticated;
create function public.admin_ch2_review_observatory()
returns jsonb language sql stable security definer set search_path=''
as $body$ select private.ch2_review_observatory() $body$;
revoke all on function public.admin_ch2_review_observatory() from public,anon,authenticated;
grant execute on function public.admin_ch2_review_observatory() to authenticated;
notify pgrst,'reload schema';
