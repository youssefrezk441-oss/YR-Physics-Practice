import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const route = readFileSync(new URL('../../ch2-review-ohmmeter.html', import.meta.url), 'utf8');
const dashboard = readFileSync(new URL('../../ch2-review-readiness.html', import.meta.url), 'utf8');
const chunks = Array.from({length: 9}, (_, i) => `<p>جزء ${i + 1}</p>`);
const expected = chunks.join('');
const sha = createHash('sha256').update(expected).digest('hex');
const script = route.match(/<script type="module">([\s\S]*?)<\/script>/)[1]
  .replace(/import \{sb\} from .*?;/, '')
  .replace(/const HTML_SHA = '[a-f0-9]+'/, `const HTML_SHA = '${sha}'`)
  .replace(/bytes\.byteLength !== \d+/, `bytes.byteLength !== ${Buffer.byteLength(expected)}`)
  .replace('void openReview();', 'globalThis.opened = openReview();');

async function load(mode='ok') {
  let signOut;
  let inFlight = 0;
  let peak = 0;
  const results = [];
  const requests = [];
  const handlers = {};
  const child = {postMessage(data) { results.push(data); }};
  const frame = {hidden: true, contentWindow: child, removeAttribute(name) { delete this[name]; }};
  const notice = {hidden: false, textContent: ''};
  const sb = {
    auth: {
      onAuthStateChange(handler) { signOut = handler; },
      async getUser() { return mode === 'guest' ? {error: true} : {data: {user: {id: 'mock-student'}}}; },
    },
    async rpc(name, args) {
      requests.push([name, args]);
      if (name === 'ch2_review_ohmmeter') return {data: {state: {revision: 1}}};
      assert.equal(name, 'ch2_review_ohmmeter_batch');
      peak = Math.max(peak, ++inFlight);
      const index = args.p_batch;
      await new Promise(resolve => setTimeout(resolve, index % 2 ? 2 : 0));
      inFlight--;
      if (mode === 'denied') return {error: {code: '42501'}};
      if (mode === 'signout' && index === 1) signOut('SIGNED_OUT', null);
      if (mode === 'missing' && index === 2) return {data: null};
      const data = chunks[index - 1];
      return {data: mode === 'corrupt' && index === 2 ? data.replace('<p>', '<b>') : data};
    },
  };
  const context = vm.createContext({
    sb, TextEncoder, crypto: webcrypto,
    document: {getElementById(id) { return id === 'review' ? frame : notice; }},
    window: {addEventListener(name, handler) { handlers[name] = handler; }},
  });
  vm.runInContext(script, context);
  await context.opened;
  return {frame, notice, peak, requests, results, child, receive: handlers.message};
}

test('REV11 only shows verified batches and loads at most two simultaneously', async () => {
  const result = await load();
  assert.deepEqual(result.requests.map(([,args]) => args.p_batch), [1,2,3,4,5,6,7,8,9]);
  assert.equal(result.peak, 2);
  assert.equal(result.frame.srcdoc, expected);
  assert.equal(result.frame.hidden, false);
  assert.equal(result.notice.hidden, true);
});

for (const mode of ['guest','denied','missing','corrupt','signout']) {
  test(`REV11 blocks an unavailable or invalid release: ${mode}`, async () => {
    const result = await load(mode);
    assert.equal(result.frame.hidden, true);
    assert.equal(result.frame.srcdoc, undefined);
    assert.equal(result.notice.hidden, false);
    if (mode === 'guest') assert.equal(result.requests.length, 0);
    if (mode === 'denied') assert.match(result.notice.textContent, /الصف الثالث/);
  });
}

test('REV11 only relays supported messages from the workshop frame', async () => {
  const result = await load();
  const message = {type: 'yr-ohmmeter-call', id: 1, action: 'state'};
  await result.receive({source: {}, origin: 'null', data: message});
  await result.receive({source: result.child, origin: 'https://other.example', data: message});
  await result.receive({source: result.child, origin: 'null', data: {...message, action: 'answer-key'}});
  assert.equal(result.requests.length, 9);
  await result.receive({source: result.child, origin: 'null', data: message});
  assert.equal(result.requests.at(-1)[0], 'ch2_review_ohmmeter');
  assert.equal(result.results[0].data.revision, 1);
});

test('REV11 card starts hidden and checks the publication by slug', () => {
  assert.match(dashboard, /id="ohmmeterLink" hidden href="\.\/ch2-review-ohmmeter\.html/);
  assert.match(dashboard, /select\('slug'\)\.eq\('slug','ch2-review-ohmmeter'\)\.maybeSingle\(\)/);
});
