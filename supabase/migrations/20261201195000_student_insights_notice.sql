-- Two account-wide exposures of the December insights announcement; no academic data changes.
create table if not exists private.student_update_notice_views (
 user_id uuid not null references auth.users(id) on delete cascade,
 campaign text not null,
 visit_token uuid not null,
 shown_at timestamptz not null default now(),
 primary key(user_id,campaign,visit_token)
);
alter table private.student_update_notice_views enable row level security;
revoke all on private.student_update_notice_views from public,anon,authenticated;
create or replace function public.claim_student_insights_notice(p_visit_token uuid)
returns boolean
language plpgsql security definer
set search_path = pg_catalog
as $$
declare uid uuid:=auth.uid(); campaign_key constant text:='insights-dec-2026';
begin
 if uid is null or p_visit_token is null or coalesce(auth.jwt()->'app_metadata'->>'role','')<>'student'
    or now() >= timestamptz '2026-12-09 00:00:00+02' then return false; end if;
 if not exists(select 1 from public.student_profiles p left join public.student_groups g on g.group_code=p.group_code
  where p.user_id=uid and p.is_active and coalesce(g.grade_level,p.grade_level) in ('الصف الثالث الثانوي','3 ثانوي') and p.group_code ~ '^[NK]3-') then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text||':'||campaign_key,0));
 if exists(select 1 from private.student_update_notice_views v where v.user_id=uid and v.campaign=campaign_key and v.visit_token=p_visit_token) then return true; end if;
 if (select count(*) from private.student_update_notice_views v where v.user_id=uid and v.campaign=campaign_key)>=2 then return false; end if;
 insert into private.student_update_notice_views(user_id,campaign,visit_token) values(uid,campaign_key,p_visit_token);
 return true;
end;
$$;
revoke all on function public.claim_student_insights_notice(uuid) from public,anon,authenticated;
grant execute on function public.claim_student_insights_notice(uuid) to authenticated;
