import {sb} from './student-identity-api.js';
const chapter = new URLSearchParams(location.search).get('c') || '1';
if (!/^[1-6]$/.test(chapter)) throw Error('فصل غير متاح');
const prefix='azhar_v2_ch0'+chapter;
const $=id=>document.getElementById(id), app='yr-azhar-v2-ch0'+chapter, version='v2.0';
const skillNames={};
const frame=$('frame');let state=null,kind=null,token=null,ready=false,pending=null,dirty=false,busy=false,debounce=null,clockOffset=0,epoch=0,expiredRequested=false,snapshotRequest=null;
function message(t){$('status').textContent=t}
function locked(){return kind==='training'?!!state?.training_submitted_at:!!state?.exam_submitted_at}
function controls(){const ok=!!state;$('training').disabled=!ok||busy;$('exam').disabled=!ok||busy||!state?.training_submitted_at;$('save').disabled=!ok||busy||!ready||locked();$('submit').disabled=$('save').disabled;$('refresh').disabled=busy;$('timer').hidden=kind!=='exam';}
function report(){const r=state?.[kind+'_report'];const box=$('report');box.replaceChildren();box.hidden=!r;if(!r)return;function line(t){const p=document.createElement('p');p.textContent=t;box.append(p)}line(r.final?`النتيجة: ${r.earned} من ${r.total_points}`:`الدرجات المحققة: ${r.earned} من ${r.assessed_points} المصححة؛ ${r.pending_points} درجات تنتظر المراجعة اليدوية.`);{if(kind==='training')line('افتح «غلطاتي» داخل التدريب لمراجعة الأخطاء والإجابات بعد التسليم.');else for(const [s,d] of Object.entries(r.skills||{}))line(`${skillNames[s]||s}: ${d.correct} صحيحة · ${d.incorrect} خاطئة · ${d.unanswered} بلا إجابة · ${d.pending} قيد التصحيح · ${d.partial} جزئية`);line('هذا تقرير أول محاولة؛ قد يرتبط المطلب بأكثر من فكرة. الإجابات المعلّقة لا تُحتسب إتقانًا أو إخفاقًا.')}}
async function explain(){
 if(kind!=='training'||!ready||!state?.training_submitted_at||!state.training_report?.fields)return;
 const id=epoch,fields=state.training_report.fields;
 try{
 const {data,error}=await sb.rpc('yr_azhar_training_feedback',{p_chapter:Number(chapter)});
 if(error||!data)throw Error();
 if(id===epoch&&kind==='training')send('feedback',{fields,key:data});
 }catch{if(id===epoch)send('feedback',{fields,key:null})}
}
function accept(s){if(!s||s.version!==version||!Number.isInteger(s.revision))throw Error('نسخة المحتوى غير متوافقة');state=s;clockOffset=Date.parse(s.server_now)-Date.now();if(kind&&locked()){send('lock');if(ready)void explain()}report();controls()}
async function rpc(action,answers){const payload={version,revision:state?.revision??0};if(answers!==undefined)payload.answers=answers;const {data,error}=await sb.rpc(prefix+'_api',{p_action:action,p_payload:payload});if(error||!data)throw Error(error?.message||'تعذر الاتصال بالخادم');accept(data);return data}
function send(type,extra={}){if(frame.contentWindow&&token)frame.contentWindow.postMessage({app,kind,token,type,...extra},'*')}
// Keep only verified markup in this page. Answers always come from state.
const markup=new Map();
async function readSection(section){
 const {data,error}=await sb.rpc(prefix+'_read',{p_section:section});
 if(error||!data)throw Error('تعذر تحميل المحتوى');
 return data;
}
async function download(section,preloaded){
 const sha=state[section+'_sha'];
 if(sha && markup.get(section)?.sha===sha)return markup.get(section).html;
 const data=preloaded||await readSection(section);
 const buf=new TextEncoder().encode(data);
 const actual=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(actual!==state[section+'_sha'])throw Error('بصمة المحتوى غير مطابقة');
 // srcdoc resolves fragment links against the host page. Use local controls instead.
 const html=data.replace('</body>',`<style>
 nav button[data-jump]{font:inherit;color:#115452;background:#eef4f5;border:1px solid #b8d1cf;border-radius:6px;padding:5px 10px;cursor:pointer}
 .book nav button[data-jump]{background:white;border-color:#decba5}
 article[data-selected]{outline:3px solid #ad7625}
 article,.book{scroll-margin-top:74px}
 </style><script>
 (()=>{
 const book=document.querySelector('details.book');
 let selected;
 function go(target){
   if(selected)selected.removeAttribute('data-selected');
   selected=target;
   target.setAttribute('data-selected','');
   target.tabIndex=-1;
   target.focus({preventScroll:true});
   target.scrollIntoView({block:'start'});
 }
 for(const link of document.querySelectorAll('a[href^="#"]')){
   const id=link.getAttribute('href').slice(1);
   const target=document.getElementById(id);
   const button=document.createElement('button');
   button.type='button';button.dataset.jump=id;button.textContent=link.textContent;
   button.disabled=!target;
   button.onclick=()=>go(target);
   link.replaceWith(button);
 }
 if(book){
   const back=document.createElement('button');
   back.type='button';back.textContent='فهرس الكتاب';
   back.style.cssText='margin-inline-start:10px;color:#153d42;background:#ffedbb;border:0;padding:5px 10px;border-radius:6px;font:inherit;cursor:pointer';
   back.onclick=()=>{book.open=true;go(book)};
   const progress=document.getElementById('progress');
   if(progress){
     const bar=document.createElement('div');
     bar.style.cssText='display:flex;align-items:center;justify-content:center;background:#165b60;position:sticky;top:0;z-index:5;font-size:14px;padding:4px';
     progress.before(bar);progress.style.position='static';bar.append(progress,back);
   }
 }
 })();
 </script></body>`);
 markup.set(section,{sha,html});
 return html
}
async function show(section,preloaded){
 const html=await download(section,preloaded);
 if(dirty)throw Error('احفظ التعديلات أولًا');
 frame.hidden=true;ready=false;pending=null;clearTimeout(debounce);kind=section;epoch++;token=crypto.randomUUID();frame.hidden=false;frame.onload=()=>send('init',{answers:state[section+'_answers']||{},locked:locked()});frame.srcdoc=html;report();controls();message('جارٍ فتح المحتوى...')}
// Read the frame directly before saving; a postMessage change may still be queued.
function collectSnapshot(){return new Promise((resolve,reject)=>{const request=crypto.randomUUID();const timeout=setTimeout(()=>{snapshotRequest=null;reject(Error('لم تصل نسخة الإجابات من صفحة الأسئلة'))},3500);snapshotRequest={request,resolve:a=>{clearTimeout(timeout);snapshotRequest=null;resolve(a)}};send('collect',{request})})}
function validMessage(e){return e.source===frame.contentWindow&&e.origin==='null'&&e.data?.app===app&&e.data.token===token&&e.data.kind===kind}
window.addEventListener('message',e=>{if(!validMessage(e))return;const d=e.data;if(d.type==='snapshot'&&snapshotRequest?.request===d.request&&d.answers&&typeof d.answers==='object'&&!Array.isArray(d.answers)){snapshotRequest.resolve(d.answers);return}if(d.type==='ready'){ready=true;controls();void explain();message(locked()?'المحاولة مسلّمة — للعرض فقط.':'تم تحميل آخر حالة من الخادم.')}else if(d.type==='change'&&!locked()&&d.answers&&typeof d.answers==='object'&&!Array.isArray(d.answers)){pending=d.answers;dirty=true;clearTimeout(debounce);debounce=setTimeout(()=>{if(!busy)void run(()=>flush(false))},700);message('توجد تغييرات لم تُحفظ بعد.')}});
async function flush(submit){if(!kind||!ready||locked())return;clearTimeout(debounce);if(!dirty&&!submit)return;const localEpoch=epoch;
 // Temporarily prevent input while collecting and submitting; permanent lock only after server confirms.
 if(submit)frame.inert=true;
 try{
  const snapshot=structuredClone(await collectSnapshot());if(submit&&Object.keys(snapshot).length<(kind==='training'?{"1":58,"2":36,"3":35,"4":59,"5":83,"6":64}[chapter]:15)&&!confirm('توجد أسئلة بلا إجابة. هل تريد التسليم رغم ذلك؟'))return;pending=snapshot;dirty=true;
  try{await rpc(kind+(submit?'_submit':'_save'),snapshot)}catch(err){
   // A response can be lost after the server committed. Reconcile only if the server confirms closure.
   if(submit){try{await rpc('state')}catch{throw err}if(!locked())throw err;}else throw err;
  }
  if(epoch===localEpoch){if(locked()||JSON.stringify(pending??snapshot)===JSON.stringify(snapshot))dirty=false;
   if(locked())send('lock');message(submit&&locked()?'تم التسليم وتثبيت المحاولة.':dirty?'توجد تغييرات جديدة.':'تم حفظ المسودة.');
   if(dirty&&!locked())debounce=setTimeout(()=>{if(!busy)void run(()=>flush(false))},700)}
 }finally{if(submit)frame.inert=false}}

async function run(fn){if(busy)return;busy=true;controls();try{await fn()}catch(e){message('تعذر إكمال العملية: '+e.message+' — لا تعتبر الإجابات محفوظة حتى ظهور تأكيد الحفظ.')}finally{busy=false;controls();if(dirty&&!locked()&&ready&&pending)message('توجد إجابات غير محفوظة؛ اضغط حفظ المسودة أو استعد آخر حالة عند التعارض.')}}
$('training').onclick=()=>run(async()=>{if(dirty)await flush(false);if(dirty)throw Error('لم تُحفظ كل التغييرات');await show('training')});
$('exam').onclick=()=>run(async()=>{if(dirty)await flush(false);if(dirty)throw Error('لم تُحفظ كل التغييرات');if(!state.exam_started_at){if(!confirm('بدء امتحان لمدة 40 دقيقة بمحاولة واحدة؟'))return;await rpc('exam_start')}await show('exam')});
$('save').onclick=()=>run(()=>flush(false));$('submit').onclick=()=>run(async()=>{if(confirm('تسليم المحاولة نهائيًا؟ لن يمكن تعديلها بعد التسليم.'))await flush(true)});
$('refresh').onclick=()=>run(async()=>{if(dirty&&!confirm('استعادة الخادم ستستبدل التغييرات غير المحفوظة. متابعة؟'))return;
 const before=dirty;frame.inert=true;try{await rpc('state');dirty=false;await show(kind||'training')}catch(e){dirty=before;throw e}finally{frame.inert=false}});
setInterval(()=>{if(kind!=='exam'||!state?.exam_deadline)return;const left=Math.max(0,Math.ceil((Date.parse(state.exam_deadline)-(Date.now()+clockOffset))/1000));$('timer').textContent=state.exam_submitted_at?'تم التسليم':`الوقت المتبقي: ${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;if(!left&&!state.exam_submitted_at&&!busy&&!expiredRequested){expiredRequested=true;send('lock');void run(async()=>{try{await rpc('state');message('انتهى الوقت. اعتُمد آخر حفظ على الخادم.')}finally{expiredRequested=false}})}},1000);
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
// The router has already checked the session and selected this attempt.
void run(async()=>{
 message('جارٍ تحميل الأسئلة وإجاباتك المحفوظة…');
 const training=readSection('training').catch(()=>null);
 await rpc('state');
 if(state.exam_started_at&&!state.exam_submitted_at)await show('exam');
 else await show('training',await training);
});
