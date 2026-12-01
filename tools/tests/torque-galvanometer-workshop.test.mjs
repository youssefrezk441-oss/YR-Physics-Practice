import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const root=new URL('../../',import.meta.url);
const read=(path)=>readFileSync(new URL(path,root));
const m=JSON.parse(read('workshops/third-secondary-term-2-torque-galvanometer-review/public-content.json'));
test('torque/galvanometer: one final submission, two groups, 30 original bank images, no public keys',()=>{
 assert.equal(m.workshop.slug,'third-secondary-term-2-torque-galvanometer-review');
 assert.equal(createHash('sha256').update(JSON.stringify(m)).digest('hex'),'564ac43a625cc71d18604de0f240bd77c9bc95e23a032df550fb6c99809b91a0');
 assert.equal(m.tracks.length,1);
 assert.equal(m.tracks[0].mode,'final_submit');
 assert.equal(m.tracks[0].key,'home');
 assert.deepEqual(m.tracks[0].policy,{require_all_answers:true,allow_review_after_submit:true,one_submission:true});
 assert.equal(m.questions.length,30);
 assert.equal(new Set(m.questions.map(q=>q.id)).size,30);
 assert.deepEqual(m.skills.map(s=>m.questions.filter(q=>q.skill===s.id).length),[15,15]);
 for(const [i,q] of m.questions.entries()){
  assert.equal(q.order,i+1);
  assert.equal(q.track,'home');
  assert.equal(q.source_kind,'original_bank_image');
  assert.equal(q.kind,'image');
  assert.equal(q.parts.length,1);
  assert.equal(q.parts[0].input_type,'mcq');
  assert.equal(q.parts[0].options.length,4);
  assert.equal(createHash('sha256').update(read(q.image)).digest('hex'),q.image_sha256);
 }
 assert.doesNotMatch(JSON.stringify(m),/"(?:correct|answer_spec|display_answer|explanation|feedback_hint|source_answer)"\s*:/);
 const source=read('workshop.js').toString();
 assert.match(source,/const isTorqueReview=requestedSlug==='third-secondary-term-2-torque-galvanometer-review'/);
 assert.match(source,/:isTorqueReview\s*\?\[\{track_key:'home',title:'ورشة الإتقان',mode:'final_submit'\}\]/);
 assert.match(source,/القسمان معًا/);
 const nav=read('student-workspace-navigation-v1.js').toString();
 assert.match(nav,/\["openCh2TorqueGalvanometerReview",null,null,"🧲"\]/);
 assert.match(nav,/"third-secondary-term-2-torque-galvanometer-review":"openCh2TorqueGalvanometerReview"/);
 assert.match(source,/تسليم الورشة نهائيًا/);
 assert.match(read('workshop.html').toString(),/workshop\.js\?v=20261201-torque-review-v1/);
});
