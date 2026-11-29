begin;
alter table by_private.threads add column source text not null default 'student' check(source in ('student','guest'));
create table by_private.guest_settings(singleton boolean primary key default true check(singleton), enabled boolean not null default false);
insert into by_private.guest_settings values(true,false);
create table by_private.guest_keys(thread_id uuid primary key references by_private.threads(id) on delete cascade, code_hash text unique not null check(code_hash ~ '^[a-f0-9]{64}$'));
create table by_private.guest_buckets(scope text not null,bucket bigint not null,n integer not null check(n>0),expires_at timestamptz not null,primary key(scope,bucket));
create index guest_bucket_expiry on by_private.guest_buckets(expires_at);
alter table by_private.guest_settings enable row level security;
alter table by_private.guest_keys enable row level security;
alter table by_private.guest_buckets enable row level security;
revoke all on by_private.guest_settings,by_private.guest_keys,by_private.guest_buckets from public,anon,authenticated;
create function by_private.guest_limit(s text, seconds integer, ceiling integer) returns boolean language plpgsql set search_path='' as $$
declare b bigint:=floor(extract(epoch from clock_timestamp())/seconds); v integer;
begin
 insert into by_private.guest_buckets(scope,bucket,n,expires_at) values(s,b,1,to_timestamp((b+1)*seconds)+interval '1 day')
 on conflict(scope,bucket) do update set n=by_private.guest_buckets.n+1 where by_private.guest_buckets.n<ceiling returning n into v;
 return v is not null;
end $$;
revoke all on function by_private.guest_limit(text,integer,integer) from public,anon,authenticated;
create function by_private.guest_api(act text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare ip text:=p->>'ip_hash'; h text:=p->>'code_hash'; tid uuid; t by_private.threads%rowtype; body text; nm text; mode text; k uuid; seqval bigint; oldseq bigint; beforeval bigint; msgs jsonb;
begin
 if act='status' then return jsonb_build_object('enabled',exists(select 1 from by_private.guest_settings g cross join by_private.settings s where g.enabled and s.enabled));end if;
 if not exists(select 1 from by_private.guest_settings g cross join by_private.settings s where g.enabled and s.enabled) then return '{"error":"disabled"}';end if;
 if ip is null or ip !~ '^[a-f0-9]{64}$' then return '{"error":"invalid"}';end if;
 if act='gate' then
  if not by_private.guest_limit('global:request',60,300) or not by_private.guest_limit('ip:request:'||ip,60,20) then return '{"error":"rate"}';end if;
  return '{"ok":true}';
 end if;
 if act not in ('create','get','send') or h is null or h !~ '^[a-f0-9]{64}$' then return '{"error":"invalid"}';end if;
 if act in ('create','send') then
  body:=btrim(coalesce(p->>'body','')); if char_length(body) not between 1 and 3000 or octet_length(body)>12000 or body !~ '[^[:space:]]' then return '{"error":"invalid"}';end if;
  k:=(p->>'key')::uuid; if k is null then return '{"error":"invalid"}';end if;
 end if;
 if act='create' then
  mode:=p->>'identity_mode';nm:=btrim(coalesce(p->>'name',''));
  if mode is null or mode not in ('hidden','named') or (mode='named' and (char_length(nm) not between 1 and 100 or nm !~ '[^[:space:]]')) then return '{"error":"invalid"}';end if;
  perform pg_advisory_xact_lock(hashtextextended('by:guest:'||h,0));
  select thread_id into tid from by_private.guest_keys where code_hash=h;
  if found then
   if exists(select 1 from by_private.messages m where m.thread_id=tid and m.seq=1 and m.request_key=k) then return '{"ok":true}';end if;
   return '{"error":"invalid"}';
  end if;
  if not by_private.guest_limit('global:create',86400,100) or not by_private.guest_limit('ip:create:'||ip,86400,3) then return '{"error":"rate"}';end if;
  insert into by_private.threads(source,identity_mode,display_name,last_seq,last_student_seq) values('guest',mode,case when mode='named' then nm end,1,1) returning id into tid;
  insert into by_private.guest_keys values(tid,h);
  insert into by_private.messages(thread_id,seq,sender_role,body,request_key) values(tid,1,'student',body,k);
  return '{"ok":true}';
 end if;
 if act='get' then
  if not by_private.guest_limit('ip:lookup:'||ip,600,50) then return '{"error":"rate"}';end if;
 end if;
 select th.* into t from by_private.threads th join by_private.guest_keys g on g.thread_id=th.id where g.code_hash=h and th.source='guest' for update of th;
 if not found then return '{"error":"not_found"}';end if;
 tid:=t.id;
 if act='get' then
  beforeval:=coalesce((p->>'before')::bigint,9223372036854775807);
  select coalesce(jsonb_agg(jsonb_build_object('seq',m.seq,'sender_role',m.sender_role,'body',m.body,'created_at',m.created_at) order by m.seq),'[]') into msgs from (select seq,sender_role,body,created_at from by_private.messages where thread_id=tid and seq<beforeval order by seq desc limit 50)m;
  return jsonb_build_object('messages',msgs,'lifecycle',t.lifecycle,'replied',t.last_teacher_seq>0,'waiting',t.last_student_seq>t.answered_student_seq);
 end if;
 select m.seq into oldseq from by_private.messages m where m.thread_id=tid and m.sender_role='student' and m.request_key=k;
 if found then return '{"ok":true}';end if;
 if t.lifecycle='restricted' then return '{"error":"restricted"}';end if;
 if not by_private.guest_limit('global:send',86400,400) or not by_private.guest_limit('thread:send:'||h,600,5) or not by_private.guest_limit('thread:daily:'||h,86400,20) then return '{"error":"rate"}';end if;
 seqval:=t.last_seq+1;
 insert into by_private.messages(thread_id,seq,sender_role,body,request_key) values(tid,seqval,'student',body,k);
 update by_private.threads set last_seq=seqval,last_student_seq=seqval,updated_at=now(),lifecycle='active' where id=tid;
 return '{"ok":true}';
exception when invalid_text_representation or numeric_value_out_of_range then return '{"error":"invalid"}';
end $$;
revoke all on function by_private.guest_api(text,jsonb) from public,anon,authenticated;
grant usage on schema by_private to service_role;
grant execute on function by_private.guest_api(text,jsonb) to service_role;
create function public.by_guest_service(act text,p jsonb) returns jsonb language sql security invoker set search_path='' as $$select by_private.guest_api(act,p)$$;
revoke all on function public.by_guest_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.by_guest_service(text,jsonb) to service_role;
create function by_private.guest_cleanup() returns void language plpgsql set search_path='' as $$
begin
 delete from by_private.guest_buckets where expires_at<now();
 delete from by_private.threads where id in (select th.id from by_private.threads th where source='guest' and updated_at<now()-interval '180 days' and lifecycle<>'restricted' and not follow_up and not exists(select 1 from by_private.retention_holds h where h.thread_id=th.id) order by updated_at limit 250 for update skip locked);
end $$;
revoke all on function by_private.guest_cleanup() from public,anon,authenticated;
select cron.schedule('by-guest-cleanup','25 3 * * *','select by_private.guest_cleanup()');
CREATE OR REPLACE FUNCTION by_private.api(p_action text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 uid uuid:=auth.uid();
 actor text;
 enabled boolean;
 tid uuid;
 k uuid;
 t by_private.threads%rowtype;
 txt text;
 mode text;
 topic_value text;
 seq_value bigint;
 context_value bigint;
 n integer;
 off_value integer;
 before_value bigint;
 filter_value text;
 search_value text;
 result_value jsonb;
begin
 if uid is null then raise exception 'BY_FORBIDDEN' using errcode='42501'; end if;
 -- Read live account authorization, not editable user metadata or stale JWT roles.
 if exists(select 1 from by_private.settings s join public.admin_profiles a on a.user_id=s.teacher_user_id
  join auth.users u on u.id=a.user_id where a.user_id=uid and a.is_owner and a.is_active and u.raw_app_meta_data->>'role'='admin')
 then actor:='teacher';
 elsif exists(select 1 from by_private.viewers v join public.admin_profiles a on a.user_id=v.user_id
  join auth.users u on u.id=a.user_id where v.user_id=uid and v.can_read and a.is_active and not a.is_owner
  and u.raw_app_meta_data->>'role'='admin')
 then actor:='viewer';
 elsif exists(select 1 from public.student_profiles s join auth.users u on u.id=s.user_id
  where s.user_id=uid and s.is_active and u.raw_app_meta_data->>'role'='student')
 and not exists(select 1 from private.student_account_reviews r where r.user_id=uid and r.status<>'approved')
 then actor:='student';
 else raise exception 'BY_FORBIDDEN' using errcode='42501'; end if;
 select s.enabled into enabled from by_private.settings s where s.singleton;
 if p_action='status' then return jsonb_build_object('enabled',coalesce(enabled,false),'actor',actor); end if;
 if enabled is distinct from true then raise exception 'BY_DISABLED' using errcode='42501'; end if;
 if actor='viewer' and p_action not in ('counts','list','get') then raise exception 'BY_FORBIDDEN' using errcode='42501'; end if;

 if p_action='counts' then
  if actor in ('teacher','viewer') then
   return (select jsonb_build_object('total',count(*),
    'unread',count(*) filter(where last_student_seq>teacher_read_seq),
    'needs_reply',count(*) filter(where lifecycle='active' and last_student_seq>answered_student_seq),
    'follow_up',count(*) filter(where follow_up)) from by_private.threads);
  else
   return (select jsonb_build_object('unread',count(*) filter(where th.last_teacher_seq>th.student_read_seq))
    from by_private.threads th join by_private.owners o on o.thread_id=th.id where o.user_id=uid);
  end if;
 end if;

 if p_action='list' then
  off_value:=greatest(0,least(coalesce((p_payload->>'offset')::integer,0),100000));
  filter_value:=coalesce(p_payload->>'filter','all');
  search_value:=left(btrim(coalesce(p_payload->>'search','')),200);
  return (select coalesce(jsonb_agg(row_data order by priority desc, updated_at desc, id desc),'[]'::jsonb) from (
   select th.id, th.updated_at,
    case when actor in ('teacher','viewer') and th.lifecycle='active' and th.last_student_seq>th.answered_student_seq then 1 else 0 end as priority,
    jsonb_build_object('id',th.id,'source',th.source,'identity_mode',th.identity_mode,'topic',th.topic,'lifecycle',th.lifecycle,
     'updated_at',th.updated_at,'preview',left((select m.body from by_private.messages m where m.thread_id=th.id order by m.seq desc limit 1),180),
     'unread',case when actor in ('teacher','viewer') then th.last_student_seq>th.teacher_read_seq else th.last_teacher_seq>th.student_read_seq end)
     || case when actor in ('teacher','viewer') then jsonb_build_object('display_name',case when th.identity_mode='named' then th.display_name end,
      'follow_up',th.follow_up,'category',th.category,'needs_reply',th.lifecycle='active' and th.last_student_seq>th.answered_student_seq) else '{}'::jsonb end as row_data
   from by_private.threads th
   where (actor in ('teacher','viewer') or exists(select 1 from by_private.owners o where o.thread_id=th.id and o.user_id=uid))
   and (actor='student' or filter_value='all' or (filter_value='needs_reply' and th.lifecycle='active' and th.last_student_seq>th.answered_student_seq)
    or (filter_value='unread' and th.last_student_seq>th.teacher_read_seq) or (filter_value='follow_up' and th.follow_up)
    or (filter_value='waiting' and th.lifecycle='active' and th.last_student_seq<=th.answered_student_seq)
    or (filter_value='archived' and th.lifecycle='archived') or (filter_value='restricted' and th.lifecycle='restricted'))
   and (actor='student' or search_value='' or position(lower(search_value) in th.id::text)>0
    or (th.identity_mode='named' and position(lower(search_value) in lower(th.display_name))>0)
    or exists(select 1 from by_private.messages m where m.thread_id=th.id and position(lower(search_value) in lower(m.body))>0))
   order by priority desc,th.updated_at desc,th.id desc offset off_value limit 30
  ) q);
 end if;

 if p_action in ('create','send','privacy_request') then
  k:=(p_payload->>'key')::uuid;
  if k is null then raise exception 'BY_INVALID'; end if;
 end if;
 if p_action in ('create','send') then
  txt:=regexp_replace(coalesce(p_payload->>'body',''),'^[[:space:]]+|[[:space:]]+$','','g');
  if char_length(txt) not between 1 and 3000 or octet_length(txt)>12000 then raise exception 'BY_INVALID'; end if;
 end if;
 if p_action='privacy_request' then
  if actor<>'student' or coalesce(p_payload->>'type','') not in ('delete','privacy') then raise exception 'BY_FORBIDDEN' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('by:'||uid::text,0));
  if exists(select 1 from by_private.privacy_requests pr where pr.user_id=uid and pr.request_key=k) then return jsonb_build_object('ok',true); end if;
  if (select count(*) from by_private.rate_events re where re.user_id=uid and re.event_type='privacy' and re.created_at>now()-interval '24 hours')>=3 then raise exception 'BY_RATE_LIMIT'; end if;
  insert into by_private.privacy_requests(user_id,request_type,request_key) values(uid,p_payload->>'type',k);
  insert into by_private.rate_events(user_id,event_type) values(uid,'privacy');
  return jsonb_build_object('ok',true);
 end if;

 if p_action='create' then
  if actor<>'student' then raise exception 'BY_FORBIDDEN' using errcode='42501'; end if;
  mode:=p_payload->>'identity_mode'; topic_value:=nullif(p_payload->>'topic','');
  if mode is null or mode not in ('hidden','named') or (topic_value is not null and topic_value not in ('suggestion','teaching','concern','difficulty','thanks','other')) then raise exception 'BY_INVALID'; end if;
  perform pg_advisory_xact_lock(hashtextextended('by:'||uid::text,0));
  select o.thread_id into tid from by_private.owners o where o.user_id=uid and o.creation_key=k;
  if found then return jsonb_build_object('id',tid); end if;
  if (select count(*) from by_private.rate_events re where re.user_id=uid and re.event_type='create' and re.created_at>now()-interval '24 hours')>=3 then raise exception 'BY_RATE_LIMIT'; end if;
  insert into by_private.threads(identity_mode,display_name,topic,last_seq,last_student_seq)
   values(mode,case when mode='named' then (select s.full_name from public.student_profiles s where s.user_id=uid) end,topic_value,1,1)
   returning id into tid;
  insert into by_private.owners(thread_id,user_id,creation_key) values(tid,uid,k);
  insert into by_private.messages(thread_id,seq,sender_role,body,request_key) values(tid,1,'student',txt,k);
  insert into by_private.rate_events(user_id,event_type) values(uid,'create');
  return jsonb_build_object('id',tid);
 end if;

 if p_action not in ('get','mark','send','state','follow','category') then raise exception 'BY_INVALID'; end if;
 tid:=(p_payload->>'id')::uuid;
 -- Acquire per-student lock before thread lock, including rate checks across threads.
 if actor='student' and p_action='send' then perform pg_advisory_xact_lock(hashtextextended('by:'||uid::text,0)); end if;
 if actor='viewer' then
  -- A viewer must not acquire row locks or mutate read cursors.
  select th.* into t from by_private.threads th where th.id=tid and
   (actor in ('teacher','viewer') or exists(select 1 from by_private.owners o where o.thread_id=th.id and o.user_id=uid));
 else
  select th.* into t from by_private.threads th where th.id=tid and
   (actor in ('teacher','viewer') or exists(select 1 from by_private.owners o where o.thread_id=th.id and o.user_id=uid)) for update;
 end if;
 if not found then raise exception 'BY_FORBIDDEN' using errcode='42501'; end if;

 if p_action='get' then
  before_value:=coalesce((p_payload->>'before')::bigint,9223372036854775807);
  select coalesce(jsonb_agg(jsonb_build_object('seq',m.seq,'sender_role',m.sender_role,'body',m.body,'created_at',m.created_at) order by m.seq),'[]'::jsonb)
  into result_value from (select seq,sender_role,body,created_at from by_private.messages where thread_id=tid and seq<before_value order by seq desc limit 50) m;
  return jsonb_build_object('id',t.id,'source',t.source,'identity_mode',t.identity_mode,'topic',t.topic,'lifecycle',t.lifecycle,'messages',result_value)
   || case when actor in ('teacher','viewer') then jsonb_build_object('display_name',case when t.identity_mode='named' then t.display_name end,
    'follow_up',t.follow_up,'category',t.category,'needs_reply',t.lifecycle='active' and t.last_student_seq>t.answered_student_seq) else '{}'::jsonb end;
 end if;

 if p_action='mark' then
  seq_value:=coalesce((p_payload->>'seq')::bigint,0);
  if seq_value<1 then return jsonb_build_object('ok',true); end if;
  if actor='teacher' then
   if not exists(select 1 from by_private.messages where thread_id=tid and seq=seq_value and sender_role='student') then raise exception 'BY_INVALID'; end if;
   update by_private.threads set teacher_read_seq=greatest(teacher_read_seq,seq_value) where id=tid;
  else
   if not exists(select 1 from by_private.messages where thread_id=tid and seq=seq_value and sender_role='teacher') then raise exception 'BY_INVALID'; end if;
   update by_private.threads set student_read_seq=greatest(student_read_seq,seq_value) where id=tid;
  end if;
  return jsonb_build_object('ok',true);
 end if;

 if p_action='send' then
  select m.seq into seq_value from by_private.messages m where m.thread_id=tid and m.sender_role=actor and m.request_key=k;
  if found then return jsonb_build_object('id',tid,'seq',seq_value); end if;
  if t.lifecycle='restricted' then raise exception 'BY_RESTRICTED'; end if;
  if actor='student' then
   if (select count(*) from by_private.rate_events re where re.user_id=uid and re.event_type='send' and re.created_at>now()-interval '1 minute')>=10
   or (select count(*) from by_private.rate_events re where re.user_id=uid and re.event_type='send' and re.created_at>now()-interval '24 hours')>=50
   then raise exception 'BY_RATE_LIMIT'; end if;
   insert into by_private.rate_events(user_id,event_type) values(uid,'send');
  else
   context_value:=coalesce((p_payload->>'context_seq')::bigint,0);
   if context_value<1 or not exists(select 1 from by_private.messages where thread_id=tid and seq=context_value and sender_role='student') then raise exception 'BY_INVALID'; end if;
  end if;
  seq_value:=t.last_seq+1;
  insert into by_private.messages(thread_id,seq,sender_role,body,request_key) values(tid,seq_value,actor,txt,k);
  if actor='student' then
   update by_private.threads set last_seq=seq_value,last_student_seq=seq_value,updated_at=now(),lifecycle='active' where id=tid;
  else
   update by_private.threads set last_seq=seq_value,last_teacher_seq=seq_value,answered_student_seq=greatest(answered_student_seq,context_value),
     teacher_read_seq=greatest(teacher_read_seq,context_value),updated_at=now() where id=tid;
  end if;
  return jsonb_build_object('id',tid,'seq',seq_value);
 end if;

 if actor<>'teacher' then raise exception 'BY_FORBIDDEN' using errcode='42501'; end if;
 if p_action='state' then
  mode:=p_payload->>'lifecycle';
  if mode is null or mode not in ('active','archived','restricted') or (t.lifecycle='restricted' and mode='archived') then raise exception 'BY_INVALID'; end if;
  txt:=nullif(btrim(p_payload->>'reason'),'');
  if mode='restricted' and (txt is null or char_length(txt)>500) then raise exception 'BY_INVALID'; end if;
  update by_private.threads set lifecycle=mode where id=tid;
  insert into by_private.admin_actions(thread_id,action,reason) values(tid,mode,case when mode='restricted' then txt end);
 elsif p_action='follow' then
  if jsonb_typeof(p_payload->'enabled') is distinct from 'boolean' then raise exception 'BY_INVALID'; end if;
  update by_private.threads set follow_up=(p_payload->>'enabled')::boolean where id=tid;
  insert into by_private.admin_actions(thread_id,action) values(tid,'follow');
 elsif p_action='category' then
  topic_value:=nullif(p_payload->>'category','');
  if topic_value is not null and topic_value not in ('suggestion','teaching','concern','difficulty','thanks','other') then raise exception 'BY_INVALID'; end if;
  update by_private.threads set category=topic_value where id=tid;
  insert into by_private.admin_actions(thread_id,action) values(tid,'category');
 end if;
 return jsonb_build_object('ok',true);
exception when invalid_text_representation or numeric_value_out_of_range then
 raise exception 'BY_INVALID';
end
$function$
;
commit;
