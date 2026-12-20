import {sb} from './student-identity-api.js';
const $=id=>document.getElementById(id), app='yr-azhar-ch06', version='v0.7', slug='azhar-ch06-gas-laws';
const skillNames={"G01": "حركة الجزيئات والحركة البراونية", "G02": "الانتشار والانضغاط", "G03": "متغيرات الحالة وضغط الغاز", "G04": "قانون بويل ومضاعفات الحجم والضغط", "G05": "تمثيل بويل بيانيًا", "G06": "الحجم الهندسي والمكبس", "G07": "كثافة الغاز في بويل", "G08": "جهاز بويل وفرق المنسوب", "G09": "الأنبوبة الشعرية واتجاهها", "G10": "المكبس بين حيزين", "G11": "فقاعات الغاز والعمق والغوص", "G12": "خلط الغازات في أوعية معلومة", "G13": "خزان مفرغ وصمامات متعددة", "G14": "معامل التمدد الحجمي", "G15": "السيليزي والكلفن والصفر المطلق", "G16": "قانون شارل ونسب التغير", "G17": "التمثيل البياني لشارل", "G18": "جهاز شارل واحتياطاته", "G19": "الكثافة مع التسخين", "G20": "الوعاء المفتوح والمكبس", "G21": "معامل زيادة الضغط", "G22": "قانون الضغوط", "G23": "جهاز جولي", "G24": "منحنيات الضغط والحرارة", "G25": "القانون العام للغازات", "G26": "الظروف القياسية STP", "G27": "الكثافة والكتلة والتسرب", "G28": "تطبيقات مركبة ومقارنة القوانين"};
const frame=$('frame');const notes=installBookNotes();let state=null,kind=null,token=null,ready=false,pending=null,dirty=false,busy=false,debounce=null,clockOffset=0,epoch=0,expiredRequested=false,snapshotRequest=null;
function message(t){$('status').textContent=t}
function locked(){return kind==='training'?!!state?.training_submitted_at:!!state?.exam_submitted_at}
function controls(){const ok=!!state;$('training').disabled=!ok||busy;$('exam').disabled=!ok||busy||!state?.training_submitted_at;$('save').disabled=!ok||busy||!ready||locked();$('submit').disabled=$('save').disabled;$('refresh').disabled=busy;$('timer').hidden=kind!=='exam';}
function report(){const r=state?.[kind+'_report'];const box=$('report');box.replaceChildren();box.hidden=!r;if(!r)return;function line(t){const p=document.createElement('p');p.textContent=t;box.append(p)}line(r.final?`النتيجة: ${r.earned} من ${r.total_points}`:`الدرجات المحققة: ${r.earned} من ${r.assessed_points} المصححة؛ ${r.pending_points} درجات تنتظر المراجعة اليدوية.`);{for(const [s,d] of Object.entries(r.skills||{}))line(`${skillNames[s]||s}: ${d.correct} صحيحة · ${d.incorrect} خاطئة · ${d.unanswered} بلا إجابة · ${d.pending} قيد التصحيح · ${d.partial} جزئية`);line('هذا تقرير أول محاولة؛ قد يرتبط المطلب بأكثر من فكرة. الإجابات المعلّقة لا تُحتسب إتقانًا أو إخفاقًا.')}}
function accept(s){if(!s||s.version!==version||!Number.isInteger(s.revision))throw Error('نسخة المحتوى غير متوافقة');state=s;clockOffset=Date.parse(s.server_now)-Date.now();if(kind&&locked())send('lock');report();controls()}
async function rpc(action,answers){const payload={version,revision:state?.revision??0};if(answers!==undefined)payload.answers=answers;const {data,error}=await sb.rpc('azhar_ch06_api',{p_action:action,p_payload:payload});if(error||!data)throw Error(error?.message||'تعذر الاتصال بالخادم');accept(data);return data}
function send(type,extra={}){if(frame.contentWindow&&token)frame.contentWindow.postMessage({app,kind,token,type,...extra},'*')}
async function download(section){const path=`${slug}/${version}/${section}.html`;const sha=state[section+'_sha'];if(!/^[a-f0-9]{64}$/.test(sha||''))throw Error('المحتوى غير متاح');const {data:auth,error:sessionError}=await sb.auth.getSession();const accessToken=auth?.session?.access_token;if(sessionError||!accessToken)throw Error('سجل الدخول مجددًا');const url=new URL('object/authenticated/azhar-review-content/'+path.split('/').map(encodeURIComponent).join('/'),sb.storage.url.replace(/\/?$/,'/'));const headers=new Headers(sb.storage.headers);headers.set('apikey',sb.supabaseKey);headers.set('Authorization','Bearer '+accessToken);const res=await fetch(url,{headers,redirect:'error'});if(!res.ok)throw Error('تعذر تحميل المحتوى');const buf=await res.arrayBuffer();const actual=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(x=>x.toString(16).padStart(2,'0')).join('');if(actual!==sha)throw Error('بصمة المحتوى غير مطابقة');return new TextDecoder('utf-8',{fatal:true}).decode(buf)}
async function show(section){ready=false;pending=null;dirty=false;clearTimeout(debounce);const html=await download(section);kind=section;notes.set(section);epoch++;token=crypto.randomUUID();frame.hidden=false;frame.onload=()=>send('init',{answers:state[section+'_answers']||{},locked:locked()});frame.srcdoc=html;report();controls();message('جارٍ فتح المحتوى...')}
// Read the frame directly before saving; a postMessage change may still be queued.
function collectSnapshot(){return new Promise((resolve,reject)=>{const request=crypto.randomUUID();const timeout=setTimeout(()=>{snapshotRequest=null;reject(Error('لم تصل نسخة الإجابات من صفحة الأسئلة'))},3500);snapshotRequest={request,resolve:a=>{clearTimeout(timeout);snapshotRequest=null;resolve(a)}};send('collect',{request})})}
function validMessage(e){return e.source===frame.contentWindow&&e.origin==='null'&&e.data?.app===app&&e.data.token===token&&e.data.kind===kind}
window.addEventListener('message',e=>{if(!validMessage(e))return;const d=e.data;if(d.type==='snapshot'&&snapshotRequest?.request===d.request&&d.answers&&typeof d.answers==='object'&&!Array.isArray(d.answers)){snapshotRequest.resolve(d.answers);return}if(d.type==='ready'){ready=true;controls();message(locked()?'المحاولة مسلّمة — للعرض فقط.':'تم تحميل آخر حالة من الخادم.')}else if(d.type==='change'&&!locked()&&d.answers&&typeof d.answers==='object'&&!Array.isArray(d.answers)){pending=d.answers;dirty=true;clearTimeout(debounce);debounce=setTimeout(()=>{if(!busy)void run(()=>flush(false))},700);message('توجد تغييرات لم تُحفظ بعد.')}});
async function flush(submit){if(!kind||!ready||locked())return;clearTimeout(debounce);if(!dirty&&!submit)return;const localEpoch=epoch;
 // Temporarily prevent input while collecting and submitting; permanent lock only after server confirms.
 if(submit)frame.inert=true;
 try{
  const snapshot=structuredClone(await collectSnapshot());pending=snapshot;dirty=true;
  try{await rpc(kind+(submit?'_submit':'_save'),snapshot)}catch(err){
   // A response can be lost after the server committed. Reconcile only if the server confirms closure.
   if(submit){try{await rpc('state')}catch{throw err}if(!locked())throw err;}else throw err;
  }
  if(epoch===localEpoch){if(locked()||JSON.stringify(pending??snapshot)===JSON.stringify(snapshot))dirty=false;
   if(locked())send('lock');message(submit&&locked()?'تم التسليم وتثبيت المحاولة.':dirty?'توجد تغييرات جديدة.':'تم حفظ المسودة.');
   if(dirty&&!locked())debounce=setTimeout(()=>{if(!busy)void run(()=>flush(false))},700)}
 }finally{if(submit)frame.inert=false}}

async function run(fn){if(busy)return;busy=true;controls();try{await fn()}catch(e){message('تعذر إكمال العملية: '+e.message+' — لا تعتبر الإجابات محفوظة حتى ظهور تأكيد الحفظ.')}finally{busy=false;controls();if(dirty&&!locked()&&ready&&pending)message('توجد إجابات غير محفوظة؛ اضغط حفظ المسودة أو استعد آخر حالة عند التعارض.')}}
$('training').onclick=()=>run(async()=>{await notes.settle();if(dirty)await flush(false);if(dirty)throw Error('لم تُحفظ كل التغييرات');await show('training')});
$('exam').onclick=()=>run(async()=>{await notes.settle();if(dirty)await flush(false);if(dirty)throw Error('لم تُحفظ كل التغييرات');if(!state.exam_started_at){if(!confirm('بدء امتحان لمدة 45 دقيقة بمحاولة واحدة؟'))return;await rpc('exam_start')}await show('exam')});
$('save').onclick=()=>run(()=>flush(false));$('submit').onclick=()=>run(async()=>{await notes.settle();if(confirm('تسليم المحاولة نهائيًا؟ لن يمكن تعديلها بعد التسليم.'))await flush(true)});
$('refresh').onclick=()=>run(async()=>{await notes.settle();if(dirty&&!confirm('استعادة الخادم ستستبدل التغييرات غير المحفوظة. متابعة؟'))return;await rpc('state');await show(kind||'training')});
setInterval(()=>{if(kind!=='exam'||!state?.exam_deadline)return;const left=Math.max(0,Math.ceil((Date.parse(state.exam_deadline)-(Date.now()+clockOffset))/1000));$('timer').textContent=state.exam_submitted_at?'تم التسليم':`الوقت المتبقي: ${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;if(!left&&!state.exam_submitted_at&&!busy&&!expiredRequested){expiredRequested=true;send('lock');void run(async()=>{try{await rpc('state');message('انتهى الوقت. اعتُمد آخر حفظ على الخادم.')}finally{expiredRequested=false}})}},1000);
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
void run(async()=>{const {data,error}=await sb.auth.getSession();if(error||!data?.session)throw Error('سجّل الدخول من بوابة الطالب أولًا');await rpc('state');await show(state.exam_started_at&&!state.exam_submitted_at?'exam':'training')});

function installBookNotes() {
 const wrap=document.createElement('details');
 wrap.hidden=true;
 wrap.style.cssText='background:white;border:1px solid #b88d37;border-radius:12px;padding:12px;margin:12px 0;line-height:1.9';
 const summary=document.createElement('summary');
 summary.textContent='أسئلة الكتاب المدرسي · قوانين الغازات';
 summary.style.cssText='cursor:pointer;color:#0f5856;font-weight:bold';
 const tip=document.createElement('p'),status=document.createElement('p'),area=document.createElement('div'),save=document.createElement('button');
 tip.textContent='تدريب إضافي داخل الورشة. إجاباتك هنا تُحفظ للمراجعة الذاتية ولا تغيّر درجة محاولتك.';
 save.type='button';save.textContent='حفظ إجابات الكتاب';save.hidden=true;status.setAttribute('role','status');
 wrap.append(summary,tip,status,area,save);frame.before(wrap);
 let rev=null,values={},serial=0,done=0,saving=false,timer;
 async function persist(){
  if(saving||rev===null||serial===done)return;
  const tick=serial;
  saving=true;save.disabled=true;status.textContent='جارٍ الحفظ…';
  try{
   const {data,error}=await sb.rpc('azhar_school_ch06_notes',{p_answers:{...values},p_revision:rev});
   if(error||!Number.isInteger(data?.revision))throw Error();
   rev=data.revision;done=tick;status.textContent='حُفظت إجابات الكتاب.';
  }catch{status.textContent='تعذر الحفظ. احتفظ بنسخة من إجاباتك وتأكد من عدم فتح الورشة في نافذة أخرى.'}
  finally{saving=false;save.disabled=false;if(serial!==tick)timer=setTimeout(persist,600)}
 }
 save.onclick=persist;
 wrap.ontoggle=async()=>{
  if(!wrap.open||rev!==null||saving)return;
  status.textContent='جارٍ تحميل الأسئلة…';saving=true;
  try{
   const {data,error}=await sb.rpc('azhar_school_ch06_notes',{p_answers:null,p_revision:null});
   if(error||data?.questions?.length!==24)throw Error();
   values=data.answers;rev=data.revision;
   data.questions.forEach(([source,prompt],i)=>{
    const item=document.createElement('label'),tag=document.createElement('strong'),q=document.createElement('div'),input=document.createElement('textarea');
    tag.textContent='من الكتاب المدرسي · ص '+source;tag.style.color='#785114';
    q.textContent=prompt;input.value=values[i+1]||'';input.maxLength=900;input.rows=3;input.placeholder='اكتب إجابتك هنا';
    input.style.cssText='width:100%;box-sizing:border-box;padding:9px;border:1px solid #b9c9cf;font:inherit;border-radius:8px;margin-bottom:16px';
    input.oninput=()=>{values[i+1]=input.value;serial++;clearTimeout(timer);status.textContent='توجد تعديلات لم تُحفظ.';timer=setTimeout(persist,800)};
    item.append(tag,q,input);area.append(item)
   });status.textContent='';save.hidden=false;
  }catch{status.textContent='تعذر التحميل. أغلق قسم الكتاب وأعد فتحه للمحاولة مجددًا.'}
  finally{saving=false}
 };
 window.addEventListener('beforeunload',e=>{if(serial!==done){e.preventDefault();e.returnValue=''}});
 return {set(section){wrap.hidden=section!=='training';if(wrap.hidden)wrap.open=false},async settle(){clearTimeout(timer);await persist();if(serial!==done||saving)throw Error('انتظر حفظ إجابات الكتاب ثم حاول مرة أخرى')}};
}
