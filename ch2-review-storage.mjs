const bucket = 'ch2-review-content';

export async function loadReviewStorage(sb, slug, sha256) {
  const {data: ready, error: lookupError} = await sb.rpc('ch2_review_storage_ready', {
    p_slug: slug,
    p_sha256: sha256,
  });
  if (lookupError) throw lookupError;
  if (ready === false) return null;
  if (ready !== true) throw new Error('Invalid review storage release');

  const {data: file, error: downloadError} = await sb.storage.from(bucket)
    .download(slug + '/' + sha256 + '.bin');
  if (downloadError) throw downloadError;
  if (!file) throw new Error('Review file unavailable');

  const bytes = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (actual !== sha256) throw new Error('Review content integrity mismatch');

  return new TextDecoder('utf-8', {fatal: true}).decode(bytes);
}
