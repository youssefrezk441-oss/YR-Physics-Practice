begin;
create or replace function by_private.guest_api(act text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
  select coalesce(jsonb_agg(jsonb_build_object('seq',m.seq,'sender_role',m.sender_role,'body',m.body,'created_at',m.created_at) order by m.seq),'[]') into msgs from (select z.seq,z.sender_role,z.body,z.created_at from by_private.messages z where z.thread_id=tid and z.seq<beforeval order by z.seq desc limit 50)m;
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
commit;
