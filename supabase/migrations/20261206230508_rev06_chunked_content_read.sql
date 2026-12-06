-- REV06: authenticated bounded reads of the existing, verified student-only HTML.
-- No content, progress, answer key or grade rows are changed.
create function private.ch2_review_mutual_force_batch(p_batch integer)
returns text
language plpgsql stable security definer set search_path = ''
as $body$
declare
  uid uuid := auth.uid();
  batch_html text;
  n bigint;
begin
  if uid is null or not exists (
    select from public.student_profiles p
    where p.user_id = uid and p.is_active
      and p.grade_level in ('الصف الثالث الثانوي','3 ثانوي')
  ) or not exists (
    select from public.ch2_review_published_content c
    where c.slug = 'ch2-review-mutual-force'
  ) then
    raise exception 'Review unavailable or not eligible' using errcode = '42501';
  end if;
  if p_batch is null or p_batch not between 1 and 12 then
    raise exception 'Invalid review batch' using errcode = '22023';
  end if;
  select count(*), string_agg(s.chunk, '' order by s.part)
    into n, batch_html
    from private.ch2_review_mutual_force_stage s
    where s.part between (p_batch - 1) * 4 + 1 and p_batch * 4;
  if n <> 4 or batch_html is null or octet_length(batch_html) > 3400000 then
    raise exception 'Review batch integrity error' using errcode = '22023';
  end if;
  return batch_html;
end
$body$;
revoke all on function private.ch2_review_mutual_force_batch(integer) from public, anon, authenticated;

create function public.ch2_review_mutual_force_batch(p_batch integer)
returns text language sql stable security definer set search_path = ''
as $body$ select private.ch2_review_mutual_force_batch(p_batch) $body$;
revoke all on function public.ch2_review_mutual_force_batch(integer) from public, anon, authenticated;
grant execute on function public.ch2_review_mutual_force_batch(integer) to authenticated;
notify pgrst, 'reload schema';
