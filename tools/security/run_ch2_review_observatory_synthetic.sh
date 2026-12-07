#!/usr/bin/env bash
# Disposable local PostgreSQL only: never accepts a database URL or student records.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
name="yr-ch2-observatory-fixture-$RANDOM-$$"
cleanup(){ docker rm -f "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker run -d --name "$name" --network none -e POSTGRES_PASSWORD=test -e POSTGRES_DB=observatory_fixture postgres:17-alpine >/dev/null
ready=false
for _ in $(seq 1 60); do
  if docker exec "$name" psql -X -v ON_ERROR_STOP=1 -U postgres -d observatory_fixture -Atc 'SELECT 1' 2>/dev/null | grep -qx 1; then ready=true; break; fi
  sleep 1
done
if [[ "$ready" != true ]]; then echo "Disposable PostgreSQL never became ready" >&2; exit 1; fi
{
cat <<'SQL'
create role anon nologin;
create role authenticated nologin;
create schema auth;
create schema private;
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)$$;
create function auth.uid() returns uuid language sql stable as $$select nullif(auth.jwt()->>'sub','')::uuid$$;
grant usage on schema auth to anon,authenticated;
create table public.admin_profiles(user_id uuid primary key,is_active boolean,is_owner boolean);
create table public.student_profiles(user_id uuid primary key,student_code text,full_name text,group_code text,is_active boolean,grade_level text);
create table public.ch2_review_published_content(slug text primary key,published_at timestamptz);
create table private.ch2_review_answer_keys(slug text primary key,idea_count int,keys jsonb);
create table public.ch2_review_progress(owner_id uuid,slug text,submitted boolean,first_score int,mastered_score int,total_points int,updated_at timestamptz,state jsonb);
insert into public.admin_profiles values
 ('00000000-0000-0000-0000-000000000001',true,true),
 ('00000000-0000-0000-0000-000000000002',true,false),
 ('00000000-0000-0000-0000-000000000003',false,true);
insert into public.student_profiles values
 ('00000000-0000-0000-0000-000000000011','T-01','Synthetic A','TEST',true,'3 ثانوي'),
 ('00000000-0000-0000-0000-000000000012','T-02','Synthetic B','TEST',true,'الصف الثالث الثانوي'),
 ('00000000-0000-0000-0000-000000000013','T-DEMO','Synthetic Demo','DEMO3',true,'3 ثانوي'),
 ('00000000-0000-0000-0000-000000000014','T-INACTIVE','Synthetic Inactive','TEST',false,'3 ثانوي'),
 ('00000000-0000-0000-0000-000000000015','T-OTHER','Synthetic Other','TEST',true,'2 ثانوي');
insert into public.ch2_review_published_content values ('fixture',now()),('unkeyed',now());
insert into private.ch2_review_answer_keys values ('fixture',1,'{"q1":"A","q2":"B","q3":"C","q4":"D"}');
insert into public.ch2_review_progress values
 ('00000000-0000-0000-0000-000000000011','fixture',true,1,2,4,now(),'{"choices":{"q1":"A","q2":"A","q3":"A"},"corrected":{"q2":"B"}}'),
 ('00000000-0000-0000-0000-000000000012','fixture',false,0,0,4,now(),'{"choices":{"q1":"B"}}'),
 ('00000000-0000-0000-0000-000000000013','fixture',true,4,4,4,now(),'{"choices":{"q1":"A"}}');
SQL
cat "$root/supabase/migrations/20261207000000_ch2_review_observatory.sql"
cat <<'SQL'

-- Unauthorized roles and metadata alone must not cross the boundary.
set role anon;
do $$begin
  begin perform public.admin_ch2_review_observatory(); raise exception 'anon unexpectedly allowed';
  exception when insufficient_privilege then null; end;
end$$;
reset role;
set role authenticated;
do $$declare claims jsonb;
begin
  for claims in select value from jsonb_array_elements('[
    {},
    {"sub":"00000000-0000-0000-0000-000000000011","app_metadata":{"role":"student"}},
    {"sub":"00000000-0000-0000-0000-000000000011","app_metadata":{"role":"admin"}},
    {"sub":"00000000-0000-0000-0000-000000000002","app_metadata":{"role":"admin"}},
    {"sub":"00000000-0000-0000-0000-000000000003","app_metadata":{"role":"admin"}},
    {"sub":"00000000-0000-0000-0000-000000000001","user_metadata":{"role":"admin"}}
  ]'::jsonb)
  loop
    perform set_config('request.jwt.claims',claims::text,false);
    begin perform public.admin_ch2_review_observatory(); raise exception 'unauthorized identity unexpectedly allowed';
    exception when insufficient_privilege then null; end;
  end loop;
  perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-000000000001","app_metadata":{"role":"admin"}}',false);
  begin perform private.ch2_review_observatory(); raise exception 'private function unexpectedly accessible';
  exception when insufficient_privilege then null; end;
  begin perform keys from private.ch2_review_answer_keys; raise exception 'answer keys unexpectedly accessible';
  exception when insufficient_privilege then null; end;
end$$;
do $$declare d jsonb; q jsonb; submitted jsonb; draft jsonb;
begin
  d:=public.admin_ch2_review_observatory();
  if jsonb_array_length(d->'students')<>2 or jsonb_array_length(d->'workshops')<>1 or jsonb_array_length(d->'attempts')<>2 then raise exception 'wrong roster/workshop/attempt scope'; end if;
  if d::text ~ '"(answer|keys|choices|corrected)"[[:space:]]*:' then raise exception 'raw answer data leaked'; end if;
  select value into strict submitted from jsonb_array_elements(d->'attempts') where value->>'student'='T-01';
  select value into strict draft from jsonb_array_elements(d->'attempts') where value->>'student'='T-02';
  if (submitted->>'first')::int<>1 or (submitted->>'mastered')::int<>2 or (submitted->>'points')::int<>4 or (submitted->>'answered')::int<>3 then raise exception 'wrong submitted metrics'; end if;
  if jsonb_array_length(draft->'questions')<>0 or (draft->>'answered')::int<>1 then raise exception 'draft leaked question diagnostics'; end if;
  select jsonb_object_agg(value->>'id',value->>'status') into q from jsonb_array_elements(submitted->'questions');
  if q is distinct from '{"q1":"correct","q2":"repaired","q3":"wrong","q4":"blank"}'::jsonb then raise exception 'wrong diagnostic classifications: %',q; end if;
  if (select value->>'initial_blank' from jsonb_array_elements(submitted->'questions') where value->>'id'='q4') is distinct from 'true' then raise exception 'blank classification missing'; end if;
end$$;
reset role;
select 'Observatory owner-only synthetic PostgreSQL authorization PASS';
SQL
} | docker exec -i "$name" psql -X -v ON_ERROR_STOP=1 -U postgres -d observatory_fixture
