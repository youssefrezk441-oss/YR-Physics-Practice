import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {loadReviewStorage} from '../../ch2-review-storage.mjs';

const slug = 'ch2-review-ammeter';
const html = '<main dir="rtl">مجزئ التيار</main>';
const sha = createHash('sha256').update(html).digest('hex');

function client({ready = true, blob = new Blob([html]), lookupError, downloadError} = {}) {
  const downloads = [];
  const sb = {
    async rpc(name, args) {
      assert.equal(name, 'ch2_review_storage_ready');
      assert.deepEqual(args, {p_slug: slug, p_sha256: sha});
      return {data: ready, error: lookupError};
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, 'ch2-review-content');
        return {
          async download(name) {
            downloads.push(name);
            return {data: blob, error: downloadError};
          },
        };
      },
    },
  };
  return {sb, downloads};
}

test('an inactive release keeps the existing workshop source without contacting Storage', async () => {
  const {sb, downloads} = client({ready: false});
  assert.equal(await loadReviewStorage(sb, slug, sha), null);
  assert.deepEqual(downloads, []);
});

test('an active release reads the exact version from private Storage and preserves Arabic UTF-8', async () => {
  const {sb, downloads} = client();
  assert.equal(await loadReviewStorage(sb, slug, sha), html);
  assert.deepEqual(downloads, [slug + '/' + sha + '.bin']);
});

test('an access failure never falls back to a database download', async () => {
  const lookup = client({lookupError: new Error('lookup denied')});
  await assert.rejects(loadReviewStorage(lookup.sb, slug, sha), /lookup denied/);
  assert.deepEqual(lookup.downloads, []);
  const download = client({downloadError: new Error('download denied')});
  await assert.rejects(loadReviewStorage(download.sb, slug, sha), /download denied/);
});

test('a corrupted file never reaches the workshop frame', async () => {
  const {sb} = client({blob: new Blob([html+'x'])});
  await assert.rejects(loadReviewStorage(sb, slug, sha), /integrity mismatch/);
});
