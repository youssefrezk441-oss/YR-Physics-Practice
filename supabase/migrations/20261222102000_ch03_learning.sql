begin;
create table private.ch3_items(
 slug text primary key, title text not null, area text not null check(area in ('notes','training','book','exam','lab')),
 version_id uuid unique references private.workshop_versions(id), pages integer, position integer not null,
 enabled boolean not null default false, cohorts text[] not null default '{}',
 check((area in ('training','book','exam'))=(version_id is not null)));
create table private.ch3_pages(slug text references private.ch3_items(slug),page_no int check(page_no>0),jpeg bytea not null,hash text not null check(hash=encode(sha256(jpeg),'hex')),primary key(slug,page_no));
create table private.ch3_limits(learner uuid primary key, since timestamptz not null, hits int not null);
alter table private.ch3_pages enable row level security;
alter table private.ch3_limits enable row level security;
revoke all on private.ch3_pages,private.ch3_limits from public,anon,authenticated;
create table private.ch3_work(
 learner uuid, version_id uuid references private.workshop_versions(id), rev integer not null default 0, answers jsonb not null default '{}',
 finished timestamptz, primary key(learner,version_id));
create table private.ch3_result(
 learner uuid,version_id uuid,part uuid references private.workshop_question_parts(id), key_id uuid references private.workshop_part_key_versions(id),
 outcome text not null check(outcome in ('correct','wrong','pending','blank','partial')), mastered timestamptz, tries integer default 0,
 primary key(learner,version_id,part),foreign key(learner,version_id) references private.ch3_work(learner,version_id));
alter table private.ch3_items enable row level security;
alter table private.ch3_work enable row level security;
alter table private.ch3_result enable row level security;
revoke all on private.ch3_items,private.ch3_work,private.ch3_result from public,anon,authenticated;
insert into private.ch3_items(slug,title,area,pages,position) values ('L01','المحاضرة الأولى','notes',20,1),('L02','المحاضرة الثانية','notes',15,2);
insert into private.ch3_items(slug,title,area,version_id,position)
select d.slug,d.title,case when d.slug='ch03-l01-book-homework' then 'book' else 'training' end,v.id,d.lecture_no
from private.workshop_definitions d join private.workshop_versions v on v.workshop_id=d.id
where (d.slug,v.id) in (('ch03-l01-home-training','61f71d96-9448-448a-adfe-89feb19d0d42'),('ch03-l02-home-training','79bffc99-d6db-4c88-afeb-582e11c7d609'),('ch03-l01-book-homework','5bf7c8c9-cc22-4661-8bdb-bd806d5aa40d'));
do $$ begin if (select count(*) from private.ch3_items)<>5 then raise exception 'Version mismatch';end if;end $$;
-- Only the server can call this function. Identity is verified on every edge request.
create function public.yr_ch03(u uuid, b jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 g text; a text:=b->>'action'; i private.ch3_items; w private.ch3_work; v uuid; r jsonb; e jsonb; x record; val text; k uuid; k_count integer;
begin
select p.group_code into strict g from public.student_profiles p join public.student_groups s on s.group_code=p.group_code and s.grade_level=p.grade_level and s.is_active
where p.user_id=u and p.is_active and p.grade_level='الصف الثالث الثانوي';
if a='list' then
 select coalesce(jsonb_agg(jsonb_build_object('id',j.slug,'title',j.title,'area',j.area,'pages',j.pages,'done',h.finished is not null,'saved',h.rev>0) order by j.position),'[]') into r
 from private.ch3_items j left join private.ch3_work h on h.version_id=j.version_id and h.learner=u where j.enabled and g=any(j.cohorts);
 return r;
end if;
if a='mistakes' then
 select coalesce(jsonb_agg(jsonb_build_object('id',j.slug,'title',j.title,'question',q.question_ref,'name',q.title,'label',p.label,'part',p.id,'skill',s.name,'outcome',m.outcome,'type',p.input_type,'tries',m.tries) order by s.name,j.position,q.question_ref,p.sort_order),'[]') into r
 from private.ch3_result m join private.ch3_items j on j.version_id=m.version_id join private.workshop_question_parts p on p.id=m.part join private.workshop_questions q on q.id=p.question_id join private.workshop_skills s on s.version_id=q.version_id and s.skill_ref=q.skill_ref
 where m.learner=u and j.enabled and g=any(j.cohorts) and m.outcome in ('wrong','blank','partial') and m.mastered is null;
 return r;
end if;
select * into strict i from private.ch3_items where slug=b->>'id' and enabled and g=any(cohorts) for share;
v:=i.version_id;
if a='page' and i.area='notes' and (b->>'page')::int between 1 and i.pages then
 insert into private.ch3_limits as lim (learner,since,hits) values(u,now(),1) on conflict(learner) do update set
 hits=case when lim.since < now()-interval '1 minute' then 1 else lim.hits+1 end,
 since=case when lim.since < now()-interval '1 minute' then now() else lim.since end returning hits into k_count;
 if k_count>35 then raise exception 'Rate limit';end if;
 select jsonb_build_object('id',i.slug,'page',page_no,'jpeg',encode(jpeg,'base64')) into strict r from private.ch3_pages where slug=i.slug and page_no=(b->>'page')::int;
 return r;end if;
if v is null then raise exception 'Denied';end if;
if a='image' then
 select to_jsonb(image_path) into strict r from private.workshop_questions where version_id=v and question_ref=b->>'question' and active;
 return r;
end if;
if a='open' then
 select * into w from private.ch3_work where learner=u and version_id=v;
 select jsonb_agg(jsonb_build_object('ref',q.question_ref,'title',q.title,'skill',s.name,'parts',(select jsonb_agg(jsonb_build_object('id',p.id,'label',p.label,'type',p.input_type,'options',p.options_public,'outcome',m.outcome) order by p.sort_order) from private.workshop_question_parts p left join private.ch3_result m on m.learner=u and m.part=p.id and m.version_id=v where p.question_id=q.id)) order by t.sort_order) into r
 from private.workshop_questions q join private.workshop_skills s on s.skill_ref=q.skill_ref and s.version_id=v join private.workshop_track_questions t on t.question_id=q.id join private.workshop_tracks tr on tr.id=t.track_id and tr.track_key='home' where q.active and q.version_id=v;
 return jsonb_build_object('questions',r,'answers',coalesce(w.answers,'{}'),'rev',coalesce(w.rev,0),'done',w.finished is not null);
end if;
if a='feedback' and i.area='training' then
select jsonb_build_object('text',kv.explanation) into strict r from private.ch3_result m join private.workshop_part_key_versions kv on kv.id=m.key_id
where m.learner=u and m.version_id=v and m.part=(b->>'part')::uuid and (m.outcome='correct' or m.mastered is not null);
return r;end if;
if a='retry' then
 select m.key_id into strict k from private.ch3_result m where m.learner=u and m.version_id=v and m.part=(b->>'part')::uuid and m.mastered is null and m.outcome in ('wrong','blank','partial') for update;
 select answer_spec->>'option' into strict val from private.workshop_part_key_versions where id=k;
 if val is null or coalesce(b->>'value','') not in ('أ','ب','ج','د') then raise exception 'Manual';end if;
 update private.ch3_result set tries=tries+1,mastered=case when val=b->>'value' then now() end where learner=u and version_id=v and part=(b->>'part')::uuid;
 return jsonb_build_object('ok',val=b->>'value');
end if;
if a not in ('save','submit') or a is null or jsonb_typeof(b->'answers') is distinct from 'object' then raise exception 'Invalid';end if;
insert into private.ch3_work(learner,version_id) values(u,v) on conflict do nothing;
select * into strict w from private.ch3_work where learner=u and version_id=v for update;
if w.finished is not null or w.rev is distinct from (b->>'rev')::int then raise exception 'Conflict';end if;
e:=b->'answers';
for x in select p.id,p.input_type,p.options_public from private.workshop_question_parts p join private.workshop_questions q on q.id=p.question_id and q.active join private.workshop_track_questions t on t.question_id=q.id join private.workshop_tracks tr on tr.id=t.track_id and tr.track_key='home' where p.version_id=v loop
 val:=b->'answers'->>x.id::text;
 if val is null and (a='submit' or e?x.id::text) then raise exception 'Incomplete';end if;
 if val is not null then
 if jsonb_typeof(e->x.id::text)<>'string' or length(val)>4000 or (trim(val)='' and (i.area='training' or val<>'')) then raise exception 'Invalid value';end if;
 if val<>'' and x.input_type='mcq' and not exists(select 1 from jsonb_array_elements(x.options_public) opt where opt->>'value'=val) then raise exception 'Invalid option';end if;
 e:=e-x.id::text;
 if a='submit' then
 select kv.id,kv.answer_spec into strict k,r from private.workshop_part_key_versions kv join private.workshop_part_key_activations ka on ka.key_version_id=kv.id and ka.part_id=kv.part_id where kv.part_id=x.id order by ka.activated_at desc,kv.version_no desc limit 1;
 insert into private.ch3_result(learner,version_id,part,key_id,outcome) values(u,v,x.id,k,
 case when val='' then 'blank' when x.input_type='text' then 'pending' when val=r->>'option' then 'correct' else 'wrong' end);
 end if;end if;
end loop;
if e<>'{}' then raise exception 'Unknown field';end if;
update private.ch3_work set rev=rev+1,answers=b->'answers',finished=case when a='submit' then now() end where learner=u and version_id=v;
return jsonb_build_object('rev',w.rev+1,'done',a='submit');
end $$;
revoke all on function public.yr_ch03(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.yr_ch03(uuid,jsonb) to service_role;
create table private.ch3_reviews(
 id uuid primary key default gen_random_uuid(),learner uuid not null,version_id uuid not null,part uuid not null,reviewer uuid not null,decision text not null,recorded_at timestamptz not null default now(),
 foreign key(learner,version_id,part) references private.ch3_result(learner,version_id,part));
alter table private.ch3_reviews enable row level security;
revoke all on private.ch3_reviews from public,anon,authenticated;
-- Internal staff workflow only. Reviewer identity must come from the authenticated teacher service.
create function private.yr_ch03_review(u uuid,v uuid,p uuid,teacher uuid,decision text) returns void language plpgsql security definer set search_path='' as $$
begin
 if teacher is null or decision is null or decision not in ('partial','wrong','correct','mastered') then raise exception 'Invalid';end if;
 update private.ch3_result m set outcome=case when decision='mastered' then m.outcome else decision end,
 mastered=case when decision='mastered' then now() else null end
 where m.learner=u and m.version_id=v and m.part=p and m.mastered is null
 and exists(select 1 from private.workshop_question_parts x where x.id=p and x.input_type='text') and
 ((decision='mastered' and m.outcome in ('wrong','partial','blank')) or (decision<>'mastered' and m.outcome='pending'));
 if not found then raise exception 'Invalid state';end if;
 insert into private.ch3_reviews(learner,version_id,part,reviewer,decision) values(u,v,p,teacher,decision);
end $$;
revoke all on function private.yr_ch03_review(uuid,uuid,uuid,uuid,text) from public,anon,authenticated;
commit;
