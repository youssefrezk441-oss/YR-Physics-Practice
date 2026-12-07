begin;

-- Storage may check object metadata before serving a private download.
set local lock_timeout = '4s';
alter policy "Published review files for active third secondary students"
on storage.objects
using (
  bucket_id = 'ch2-review-content'
  and storage.allow_any_operation(array['object.get_authenticated', 'object.get_authenticated_info'])
  and private.ch2_review_storage_allowed(name)
);

commit;
