import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash, webcrypto} from 'node:crypto';
import vm from 'node:vm';
import {loadReviewStorage} from '../../ch2-review-storage.mjs';

const page=readFileSync(new URL('../../ch2-review-mutual-force.html',import.meta.url),'utf8');
const parts=Array.from({length:12},(_,i)=>'جزء '+(i+1)+' — <p>sample</p>');
const full=parts.join('');
const hash=createHash('sha256').update(full).digest('hex');
assert.match(page,/b27b75cb4b6a6f915994d9ba65d2cba9b6562b1b48d424f6f090250b421ae459/);
assert.match(page,/39639100/);
const code=page.match(/<script type="module">([\s\S]*?)<\/script>/)[1]
  .replace(/import \{sb\} from .*?;/,'')
  .replace(/import \{loadReviewStorage\} from .*?;/,'')
  .replace('b27b75cb4b6a6f915994d9ba65d2cba9b6562b1b48d424f6f090250b421ae459',hash)
  .replace('39639100',String(Buffer.byteLength(full)))
  .replace('void openReview();','globalThis.done = openReview();');

async function run(mode='ok') {
  let signout, inFlight=0, peak=0;
  const calls=[];
  const frame={hidden:true,removeAttribute(k){delete this[k]}};
  const notice={hidden:false,textContent:'loading'};
  const sb={
    auth:{
      onAuthStateChange(fn){signout=fn},
      async getUser(){if(mode==='auth-fail')throw Error('network');return {data:{user:{id:'mock-student'}}}}
    },
    from(){throw Error('Legacy monolithic request')},
    async rpc(name,{p_batch}){
      if(name==='ch2_review_storage_ready')return {data:false};
      assert.equal(name,'ch2_review_mutual_force_batch');
      calls.push(p_batch);peak=Math.max(peak,++inFlight);
      await new Promise(r=>setTimeout(r,p_batch%2?2:0));
      inFlight--;
      if(mode==='denied')return {error:{code:'42501'}};
      if(mode==='missing'&&p_batch===3)return {data:null};
      if(mode==='signout'&&p_batch===1)signout('SIGNED_OUT',null);
      const data=parts[p_batch-1];
      return {data:mode==='corrupt'&&p_batch===3?data.replace('sample','tamper'):data};
    }
  };
  const ctx=vm.createContext({sb,loadReviewStorage,TextEncoder,crypto:webcrypto,document:{getElementById(id){return id==='review'?frame:notice}},window:{addEventListener(){}}});
  vm.runInContext(code,ctx);
  await ctx.done;
  return {frame,notice,calls,peak};
}
test('REV06 loads twelve batches in order, at most two concurrent requests',async()=>{
  const r=await run();assert.deepEqual(r.calls,Array.from({length:12},(_,i)=>i+1));
  assert.equal(r.peak,2);assert.equal(r.frame.srcdoc,full);assert.equal(r.frame.hidden,false);assert.equal(r.notice.hidden,true);
});
for(const mode of ['missing','corrupt','denied','signout','auth-fail'])test('REV06 fails closed: '+mode,async()=>{
  const r=await run(mode);assert.equal(r.frame.hidden,true);assert.equal(r.frame.srcdoc,undefined);assert.equal(r.notice.hidden,false);
  if(mode==='denied')assert.match(r.notice.textContent,/الصف الثالث/);
  if(mode==='signout')assert.match(r.notice.textContent,/انتهت الجلسة/);
  if(mode==='auth-fail')assert.match(r.notice.textContent,/تعذر فتح/);
});
