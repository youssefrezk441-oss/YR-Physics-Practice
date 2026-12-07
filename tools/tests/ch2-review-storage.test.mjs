import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {loadReviewStorage} from '../../ch2-review-storage.mjs';

const slug = 'ch2-review-ammeter';
const html = '<main dir="rtl">مجزئ التيار</main>';
const sha = createHash('sha256').update(html).digest('hex');

function client({ready = true, lookupError, token = 'mock-student-token'} = {}) {
  const sb = {
    supabaseKey: 'mock-publishable-key',
    async rpc(name, args) {
      assert.equal(name, 'ch2_review_storage_ready');
      assert.deepEqual(args, {p_slug: slug, p_sha256: sha});
      return {data: ready, error: lookupError};
    },
    auth: {
      async getSession() {
        return {data: {session: {access_token: token}}};
      },
    },
    storage: {url: 'https://test.invalid/storage/v1'},
  };
  return sb;
}

test('an inactive release keeps the existing workshop source without contacting Storage', async t => {
  const download = t.mock.method(globalThis, 'fetch');
  const sb = client({ready: false});
  assert.equal(await loadReviewStorage(sb, slug, sha), null);
  assert.equal(download.mock.callCount(), 0);
});

test('an active release uses the authenticated route and preserves Arabic UTF-8', async t => {
  const download = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, `https://test.invalid/storage/v1/object/authenticated/ch2-review-content/${slug}/${sha}.bin`);
    assert.equal(options.headers.get('Authorization'), 'Bearer mock-student-token');
    assert.equal(options.headers.get('apikey'), 'mock-publishable-key');
    return new Response(html);
  });
  assert.equal(await loadReviewStorage(client(), slug, sha), html);
  assert.equal(download.mock.callCount(), 1);
});

test('an access failure never falls back to a database download', async t => {
  const download = t.mock.method(globalThis, 'fetch', async () => new Response('', {status: 400}));
  await assert.rejects(loadReviewStorage(client({lookupError: new Error('lookup denied')}), slug, sha), /lookup denied/);
  await assert.rejects(loadReviewStorage(client({token: null}), slug, sha), /session unavailable/);
  assert.equal(download.mock.callCount(), 0);
  await assert.rejects(loadReviewStorage(client(), slug, sha), /download failed \(400\)/);
  assert.equal(download.mock.callCount(), 1);
});

test('a corrupted file never reaches the workshop frame', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(html + 'x'));
  await assert.rejects(loadReviewStorage(client(), slug, sha), /integrity mismatch/);
});
