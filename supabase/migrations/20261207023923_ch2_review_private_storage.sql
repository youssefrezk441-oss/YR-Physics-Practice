begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ch2-review-content', 'ch2-review-content', false, 50000000, array['application/octet-stream']);

create table private.ch2_review_storage_releases (
  slug text not null references public.ch2_review_published_content(slug),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  byte_count integer not null check (byte_count between 1 and 50000000),
  object_name text generated always as (slug || '/' || sha256 || '.bin') stored unique,
  active boolean not null default false,
  primary key (slug, sha256)
);

alter table private.ch2_review_storage_releases enable row level security;
revoke all on table private.ch2_review_storage_releases from public, anon, authenticated;

create function private.ch2_review_storage_allowed(p_object_name text)
returns boolean
language sql stable security definer set search_path = ''
as $body$
  select (select auth.uid()) is not null
     and exists (
       select from public.student_profiles p
       where p.user_id = (select auth.uid()) and p.is_active
         and p.grade_level in ('الصف الثالث الثانوي', '3 ثانوي')
     )
     and exists (
       select from private.ch2_review_storage_releases r
       join public.ch2_review_published_content c using (slug)
       where r.object_name = p_object_name and r.active
     );
$body$;

revoke all on function private.ch2_review_storage_allowed(text) from public, anon, authenticated;
grant execute on function private.ch2_review_storage_allowed(text) to authenticated;

create policy "Published review files for active third secondary students"
on storage.objects for select to authenticated
using (
  bucket_id = 'ch2-review-content'
  and storage.allow_only_operation('object.get_authenticated')
  and private.ch2_review_storage_allowed(name)
);

create function public.ch2_review_storage_ready(p_slug text, p_sha256 text)
returns boolean
language sql stable security definer set search_path = ''
as $body$
  select private.ch2_review_storage_allowed(p_slug || '/' || p_sha256 || '.bin');
$body$;

revoke all on function public.ch2_review_storage_ready(text,text) from public, anon, authenticated;
grant execute on function public.ch2_review_storage_ready(text,text) to authenticated;

-- Only the release transfer job can copy approved student HTML. It cannot access keys,
-- notes or student records, and a release stops being exportable when activated.
create function public.ch2_review_storage_migration_chunk(p_slug text, p_sha256 text, p_part integer)
returns text
language plpgsql stable security definer set search_path = ''
as $body$
declare
  source_table text;
  content text;
begin
  if p_part is null or p_part < 1 or p_part > 64 or not exists (
    select from private.ch2_review_storage_releases
    where slug = p_slug and sha256 = p_sha256 and not active
  ) then
    raise exception 'No pending content release' using errcode = '22023';
  end if;

  source_table := case p_slug
    when 'ch2-review-ammeter' then 'ch2_review_ammeter_stage'
    when 'ch2-review-galvanometer' then 'ch2_review_galvanometer_stage'
    when 'ch2-review-mutual-force' then 'ch2_review_mutual_force_stage'
    when 'ch2-review-solenoid' then 'ch2_review_solenoid_stage'
    when 'ch2-review-torque' then 'ch2_review_torque_stage'
  end;

  if source_table is not null then
    execute pg_catalog.format('select chunk from private.%I where part = $1', source_table)
      into content using p_part;
  elsif p_slug = 'ch2-review-magnetic-force' then
    -- The historical staging table differs from the approved published release.
    select pg_catalog.substr(html, (p_part - 1) * 800000 + 1, 800000)
      into content from public.ch2_review_published_content where slug = p_slug;
  else
    raise exception 'Unsupported source release' using errcode = '22023';
  end if;

  if pg_catalog.octet_length(content) > 3300000 then
    raise exception 'Export chunk exceeds size limit' using errcode = '22023';
  end if;
  return content;
end
$body$;

revoke all on function public.ch2_review_storage_migration_chunk(text,text,integer) from public, anon, authenticated;
grant execute on function public.ch2_review_storage_migration_chunk(text,text,integer) to service_role;

notify pgrst, 'reload schema';
commit;
