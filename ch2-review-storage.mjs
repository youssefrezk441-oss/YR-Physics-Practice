const bucket = 'ch2-review-content';

export async function loadReviewStorage(sb, slug, sha256) {
  const {data: ready, error: lookupError} = await sb.rpc('ch2_review_storage_ready', {
    p_slug: slug,
    p_sha256: sha256,
  });
  if (lookupError) throw lookupError;
  if (ready === false) return null;
  if (ready !== true) throw new Error('Invalid review storage release');

  const {data: auth, error: sessionError} = await sb.auth.getSession();
  if (sessionError) throw sessionError;
  const accessToken = auth?.session?.access_token;
  if (!accessToken) throw new Error('Review session unavailable');

  // The Storage policy permits the authenticated object route used here.
  const url = new URL(
    `object/authenticated/${bucket}/${encodeURIComponent(slug)}/${encodeURIComponent(sha256)}.bin`,
    sb.storage.url.replace(/\/?$/, '/'),
  );
  const headers = new Headers(sb.storage.headers);
  headers.set('apikey', sb.supabaseKey);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const file = await fetch(url, {headers, redirect: 'error'});
  if (!file.ok) throw new Error(`Review download failed (${file.status})`);

  const bytes = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (actual !== sha256) throw new Error('Review content integrity mismatch');

  return new TextDecoder('utf-8', {fatal: true}).decode(bytes);
}
