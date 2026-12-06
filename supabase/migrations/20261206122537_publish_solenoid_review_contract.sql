create table private.ch2_review_solenoid_stage (
  part integer primary key check (part > 0),
  chunk text not null
);
revoke all on table private.ch2_review_solenoid_stage from public, anon, authenticated;

create table private.ch2_review_solenoid_notes (
  slug text primary key references private.ch2_review_answer_keys(slug),
  notes jsonb not null
);
revoke all on table private.ch2_review_solenoid_notes from public, anon, authenticated;

create policy ch2_review_solenoid_rpc_insert on public.ch2_review_progress
as restrictive for insert to authenticated with check (slug <> 'ch2-review-solenoid');
create policy ch2_review_solenoid_rpc_update on public.ch2_review_progress
as restrictive for update to authenticated using (slug <> 'ch2-review-solenoid')
with check (slug <> 'ch2-review-solenoid');
create policy ch2_review_solenoid_rpc_delete on public.ch2_review_progress
as restrictive for delete to authenticated using (slug <> 'ch2-review-solenoid');

-- The existing trigger still owns score calculation for every review.
-- Only this slug accepts nine idea positions and the approved blank-answer submission flow.
CREATE OR REPLACE FUNCTION private.ch2_review_validate_progress()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare k jsonb; c jsonb; m jsonb; sub boolean; n int; total int;
begin
 if tg_op='UPDATE' and (new.owner_id<>old.owner_id or new.slug<>old.slug) then raise exception 'immutable identity'; end if;
 select keys into k from private.ch2_review_answer_keys where slug=new.slug;
 if k is null or jsonb_typeof(new.state)<>'object' or octet_length(new.state::text)>100000 or jsonb_typeof(new.state->'choices') is distinct from 'object' or jsonb_typeof(new.state->'submitted') is distinct from 'boolean' or jsonb_typeof(new.state->'corrected') is distinct from 'object' then raise exception 'invalid review state'; end if;
 select count(*) into total from jsonb_object_keys(k);
 if exists(select 1 from jsonb_each_text(new.state->'choices') a(id,v) where not (k ? id) or v not in ('أ','ب','ج','د') or v is null) then raise exception 'invalid choice'; end if;
 if (new.slug='ch2-review-wire' and coalesce(new.state->>'current','') !~ '^([0-9]|10|11)$') or (new.slug='ch2-review-circular' and coalesce(new.state->>'current','') !~ '^[0-8]$') or (new.slug='ch2-review-solenoid' and coalesce(new.state->>'current','') !~ '^[0-4]$') or (new.slug not in ('ch2-review-wire','ch2-review-circular','ch2-review-solenoid') and coalesce(new.state->>'current','') !~ '^[0-7]$') then raise exception 'invalid idea index'; end if; sub=(new.state->>'submitted')::boolean;
 if tg_op='UPDATE' and old.submitted then
   c=old.state->'choices'; sub=true; m=coalesce(new.state->'corrected','{}'::jsonb)||coalesce(old.state->'corrected','{}'::jsonb);
   if old.state->'reviewFeedback' is not null and old.state->'reviewFeedback'<>'null'::jsonb then new.state=jsonb_set(new.state,'{reviewFeedback}',old.state->'reviewFeedback',true); end if;
 else c=new.state->'choices'; m=coalesce(new.state->'corrected','{}'::jsonb); end if;
 if sub and new.slug not in ('ch2-review-circular','ch2-review-solenoid') and (select count(*) from jsonb_object_keys(c))<>total then raise exception 'complete all answers before submission'; end if;
 if not sub then m='{}'::jsonb; end if;
 select coalesce(jsonb_object_agg(a.id,a.v),'{}'::jsonb) into m from jsonb_each_text(m) a(id,v) where k->>a.id=a.v and c->>a.id is distinct from a.v;
 new.state=jsonb_set(jsonb_set(jsonb_set(new.state,'{choices}',c,true),'{corrected}',m,true),'{submitted}',to_jsonb(sub),true);
 new.submitted=sub; new.total_points=total;
 select count(*) into n from jsonb_each_text(k) a(id,v) where c->>a.id=a.v;
 new.first_score=case when sub then n else 0 end;
 new.mastered_score=case when sub then n+(select count(*) from jsonb_object_keys(m)) else 0 end;
 new.updated_at=now(); return new;
end $function$;


create function private.ch2_review_solenoid(p_action text, p_payload jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $body$
declare
  uid uuid := auth.uid();
  workshop constant text := 'ch2-review-solenoid';
  release constant text := 'rev04-solenoid-preview-1';
  k jsonb;
  notes jsonb;
  saved jsonb;
  projected jsonb;
  response jsonb;
  submitted boolean;
  accepted boolean;
  revision integer;
  q text;
  a text;
  txt text;
  message_key uuid;
  has_feedback boolean;
begin
  if uid is null or not exists (
    select from public.student_profiles p
    where p.user_id = uid and p.is_active
      and p.grade_level in ('الصف الثالث الثانوي','3 ثانوي')
  ) then raise exception 'Not eligible' using errcode='42501'; end if;

  select keys.keys, explanations.notes into k, notes
    from private.ch2_review_answer_keys keys
    join private.ch2_review_solenoid_notes explanations using (slug)
    join public.ch2_review_published_content content using (slug)
    where keys.slug = workshop;
  if not found then raise exception 'Review unavailable' using errcode='22023'; end if;

  if p_action is null or p_action not in ('state','draft','navigate','submit','retry','feedback') then
    raise exception 'Invalid action' using errcode='22023';
  end if;
  if p_action <> 'state' and (
    jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text) > 10000
    or p_payload->>'version' is distinct from release
    or coalesce(p_payload->>'revision','') !~ '^[0-9]{1,9}$'
  ) then raise exception 'Invalid request' using errcode='22023'; end if;

  if p_action <> 'state' then
    perform pg_advisory_xact_lock(hashtextextended(workshop || ':' || uid::text, 0));
  end if;
  select p.state into saved from public.ch2_review_progress p
    where p.owner_id = uid and p.slug = workshop;
  saved := coalesce(saved, '{"choices":{},"corrected":{},"submitted":false,"current":0,"revision":0}'::jsonb);
  revision := (saved->>'revision')::integer;
  submitted := (saved->>'submitted')::boolean;
  message_key := md5('yr:ch2-review-solenoid:feedback:' || uid::text)::uuid;
  has_feedback := exists(select from by_private.owners o where o.user_id = uid and o.creation_key = message_key);

  if p_action <> 'state' and not (p_action = 'submit' and submitted) then
    if revision <> (p_payload->>'revision')::integer then
      response := jsonb_build_object('error','stale_revision');
    elsif (p_action = 'draft' and submitted) or (p_action in ('feedback','retry') and not submitted) then
      response := jsonb_build_object('error','attempt_locked');
    elsif p_action = 'feedback' and has_feedback then
      response := jsonb_build_object('error','already_sent');
    else
      if p_action in ('draft','retry') then
        q := p_payload->>'id';
        a := p_payload->>'choice';
        if q is null or not (k ? q) or a is null or a not in ('أ','ب','ج','د') then
          raise exception 'Invalid choice' using errcode='22023';
        end if;
      end if;

      case p_action
        when 'draft' then saved := jsonb_set(saved,array['choices',q],to_jsonb(a),true);
        when 'navigate' then
          if coalesce(p_payload->>'idea','') !~ '^[1-5]$' then
            raise exception 'Invalid idea' using errcode='22023';
          end if;
          saved := jsonb_set(saved,'{current}',to_jsonb((p_payload->>'idea')::integer - 1),true);
        when 'submit' then saved := jsonb_set(saved,'{submitted}','true'::jsonb,true);
        when 'retry' then
          accepted := a = (k->>q) or (saved->'corrected') ? q
            or coalesce(saved->'choices'->>q = (k->>q),false);
          if a = (k->>q) and saved->'choices'->>q is distinct from a then
            saved := jsonb_set(saved,array['corrected',q],to_jsonb(a),true);
          end if;
        when 'feedback' then
          txt := btrim(p_payload->>'body');
          if txt is null or char_length(txt) not between 1 and 1500
            or jsonb_typeof(p_payload->'anonymous') is distinct from 'boolean'
          then raise exception 'Invalid opinion' using errcode='22023'; end if;
          perform by_private.api('status','{}'::jsonb);
          perform pg_advisory_xact_lock(hashtextextended('by:' || uid::text,0));
          response := by_private.api('create',jsonb_build_object(
            'key',message_key,'identity_mode',case when (p_payload->>'anonymous')::boolean then 'hidden' else 'named' end,
            'topic','teaching','body','آراء متعلقة بورشة الملف اللولبي'||chr(10)||chr(10)||txt
          ));
          update by_private.threads set category='teaching'
            where id=(response->>'id')::uuid and category is null;
          response := null;
          has_feedback := true;
      end case;
      saved := jsonb_set(saved,'{revision}',to_jsonb(revision+1),true);
      insert into public.ch2_review_progress(owner_id,slug,state) values(uid,workshop,saved)
        on conflict(owner_id,slug) do update set state=excluded.state
        returning state into saved;
      submitted := (saved->>'submitted')::boolean;
    end if;
  end if;

  if submitted then
    select jsonb_agg(
      jsonb_build_object('id',e.id,'original',saved->'choices'->>e.id,
        'isCorrect',coalesce(saved->'choices'->>e.id=e.choice,false)) ||
      case when saved->'choices'->>e.id=e.choice or (saved->'corrected') ? e.id
        then jsonb_build_object('correct',e.choice,'note',notes->>e.id) else '{}'::jsonb end
      order by split_part(e.id,'.',1)::integer, split_part(e.id,'.',2)::integer)
    into projected from jsonb_each_text(k) e(id,choice);
  end if;

  return coalesce(response,'{}'::jsonb) || jsonb_build_object(
    'state',jsonb_build_object(
      'version',release,'revision',(saved->>'revision')::integer,'idea',(saved->>'current')::integer+1,
      'answers',saved->'choices','submitted',projected,'mastered',saved->'corrected','feedback',has_feedback),
    'correct',accepted
  );
end
$body$;
revoke all on function private.ch2_review_solenoid(text,jsonb) from public, anon, authenticated;

create function public.ch2_review_solenoid(p_action text, p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security definer set search_path=''
as $body$ select private.ch2_review_solenoid(p_action,p_payload) $body$;
revoke all on function public.ch2_review_solenoid(text,jsonb) from public, anon, authenticated;
grant execute on function public.ch2_review_solenoid(text,jsonb) to authenticated;
