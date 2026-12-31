import {sb} from './student-identity-api.js';
const main=document.querySelector('main'),bar=document.querySelector('#bar'),msg=document.querySelector('#msg');
const areas={notes:'ملازم الشرح والمراجعات',training:'الورش',lab:'معمل الفصل الثالث',book:'تصحيح ورصد واجبات كتاب الامتحان',exam:'رصد أخطاء امتحانات الحصص'};
const labels={correct:'صحيحة',wrong:'تحتاج مراجعة',partial:'إجابة جزئية',blank:'متروك في الورقة',pending:'بانتظار تصحيح المعلم'};
let items=[],busy=false,dirty=false,save=null;
function el(parent,tag,text=''){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
async function run(fn){if(busy)return;busy=true;msg.textContent='جارٍ التنفيذ…';main.inert=bar.inert=true;
try{await fn();if(msg.textContent==='جارٍ التنفيذ…')msg.textContent=''}catch{msg.textContent='تعذّر إتمام الطلب. راجع الاتصال وصلاحية الدخول، ثم أعد فتح النشاط للتحقق من آخر حفظ.'}
finally{busy=false;main.inert=bar.inert=false}}
function btn(p,t,f,alt=false){const n=el(p,'button',t);n.className=alt?'alt':'';n.onclick=()=>run(f);return n}
async function api(action,id,extra={}){const {data,error}=await sb.functions.invoke('student-explanation-reference/ch03',{body:{action,id,...extra}});if(error)throw error;return action==='page'?new Blob([data],{type:'image/jpeg'}):data.data}
function reset(back=home){main.replaceChildren();bar.replaceChildren();main.className='';document.body.className='';window.scrollTo(0,0);if(back)btn(bar,'أقسام الفصل',async()=>{if(dirty)await save();await back()},true)}
async function home(){
 const list=await api('list');items=list;reset(null);main.className='grid';
 for(const [key,title] of Object.entries(areas)){
 const box=el(main,'article');el(box,'h2',title);
 if(key==='lab'){
   const labs=[
     ['المحاضرة الأولى',[
       ['معمل فاراداي','./ch03-l01-faraday.html'],
       ['معمل اللمبة والملف','./ch03-l01-emf.html']
     ]],
     ['المحاضرة الثانية',[
       ['معمل السلك المتحرك (الساق)','https://yr-physics-rod.satiny-star-7170.chatgpt.site/?utm_source=platform']
     ]]
   ];
   for(const [lesson,links] of labs){
    el(box,'h3',lesson);
    for(const [name,href] of links){
     const a=el(box,'a',name+' ↗');
     a.href=href;a.target='_blank';a.rel='noopener noreferrer';
     a.style.cssText='display:block;padding:14px;margin:8px 0;border-radius:12px;background:#006d6e;color:white;font-weight:bold;text-align:center';
    }
   }
 }
 const rows=items.filter(i=>i.area===key);
 for(const i of rows)btn(box,i.title+(i.done?' · تم التسليم':i.saved?' · استكمال':''),()=>key==='notes'?page(i,1):activity(i));
 if(!rows.length&&key!=='lab')el(box,'p','لا يوجد محتوى متاح حاليًا.');
 if(key==='training')btn(box,'من الخطأ للإتقان',errors,true);
 }}
async function page(i,n){
 const pic=await createImageBitmap(await api('page',i.id,{page:n}));reset();document.body.className='read';
 btn(bar,'السابق',()=>page(i,n-1)).disabled=n<=1;el(bar,'span',n+' من '+i.pages);
 btn(bar,'التالي',()=>page(i,n+1)).disabled=n>=i.pages;
 const canvas=el(main,'canvas');canvas.width=pic.width;canvas.height=pic.height;canvas.getContext('2d').drawImage(pic,0,0);pic.close();canvas.oncontextmenu=e=>e.preventDefault();
 btn(bar,'تكبير / تصغير',()=>{canvas.style.width=canvas.style.width==='180%'?'100%':'180%'},true);
}
async function question(i,ref){const src=await api('image',i.id,{question:ref});if(!/^data:image\/(png|webp);base64,/.test(src))throw Error();const img=new Image();img.src=src;img.alt='صورة السؤال';await img.decode();return img}
async function activity(i){
 const st=await api('open',i.id),qs=st.questions,ans=st.answers,parts=qs.flatMap(q=>q.parts);
 const paper=i.area!=='training';let pos=0;
 save=async(final=false)=>{if(st.done)return;const r=await api(final?'submit':'save',i.id,{answers:ans,rev:st.rev});st.rev=r.rev;st.done=r.done;dirty=false;msg.textContent=final?'تم التسليم':'تم حفظ المسودة'};
 async function show(index){
 if(dirty)await save();
 const q=qs[index],img=await question(i,q.ref);pos=index;reset();
 const counter=el(bar,'span');const update=()=>counter.textContent=' '+(pos+1)+' من '+qs.length+' · سُجل '+parts.filter(p=>p.id in ans).length+' من '+parts.length;
 update();if(!st.done)btn(bar,'حفظ المسودة',()=>save(),true);
 el(main,'h2',i.title);
 if(paper&&!st.done)el(main,'p','انقل إجابتك الأصلية كما كتبتها في الورقة. لو تركت السؤال فاضي اختار «متروك في الورقة».');
 if(st.done)el(main,'strong','تم التسليم · '+parts.filter(p=>p.outcome==='correct').length+' صحيحة · '+parts.filter(p=>p.outcome==='pending').length+' بانتظار التصحيح');
 const card=el(main,'article');el(card,'h3',q.title);card.append(img);
 for(const p of q.parts){
 const f=el(card,'fieldset');el(f,'legend',p.label);
 if(st.done){el(f,'p',ans[p.id]||'متروك');el(f,'strong',labels[p.outcome]);if(!paper&&p.outcome==='correct') {
 const help=btn(f,'شرح الإجابة',async()=>{const fb=await api('feedback',i.id,{part:p.id});el(f,'p',fb.text);help.remove()},true)}
 continue}
 const controls=[];let input;
 function change(value){if(value==null)delete ans[p.id];else ans[p.id]=value;dirty=true;msg.textContent='تعديلات لم تُحفظ';update();for(const [b,v] of controls)b.setAttribute('aria-pressed',String(v===ans[p.id]))}
 if(p.type==='text'){input=el(f,'textarea');input.rows=4;input.maxLength=4000;input.value=ans[p.id]||'';input.oninput=()=>change(input.value.trim()||null)}
 for(const opt of [...p.options,...(paper?[{label:'متروك في الورقة',value:''}]:[])]){
 const b=btn(f,opt.label,()=>{if(input)input.value='';change(opt.value)},true);controls.push([b,opt.value]);b.setAttribute('aria-pressed',String(ans[p.id]===opt.value))}
 }
 if(pos)btn(main,'السابق',()=>show(pos-1),true);
 if(pos+1<qs.length)btn(main,'التالي',()=>show(pos+1));
 else if(!st.done)btn(main,'تسليم نهائي',async()=>{
 const missing=qs.findIndex(q=>q.parts.some(p=>!(p.id in ans)));
 if(missing>=0){await show(missing);msg.textContent='أكمل الفروع المتبقية أولًا.';return}
 if(confirm('بعد التسليم لن تتمكن من تغيير الإجابات. تؤكد التسليم؟')){await save(true);await activity(i)}});
 if(st.done)btn(main,'من الخطأ للإتقان',errors);
 }
 const first=qs.findIndex(q=>q.parts.some(p=>!(p.id in ans)));await show(st.done||first<0?0:first)
}
async function errors(){
 const rows=await api('mistakes');reset();el(main,'h2','من الخطأ للإتقان');
 if(!rows.length)el(main,'p','لا توجد أخطاء معلّقة بعد التصحيح.');
 for(const r of rows){const c=el(main,'article');el(c,'strong',r.skill);el(c,'p',[r.title,r.name,r.label,labels[r.outcome]].join(' · '));
 btn(c,'راجع السؤال',async()=>{const img=await question(r,r.question);reset();btn(bar,'كل الأخطاء',errors,true);el(main,'h3',r.label);main.append(img);
 if(r.type==='mcq')for(const value of 'أبجد')btn(main,value,async()=>{const x=await api('retry',r.id,{part:r.part,value});if(x.ok){await errors();if(items.find(y=>y.id===r.id)?.area==='training'){const fb=await api('feedback',r.id,{part:r.part});const note=document.createElement('article');note.textContent=fb.text;main.prepend(note)}}msg.textContent=x.ok?'أجبت بشكل صحيح. تم حفظ تقدّمك دون تغيير الدرجة الأصلية.':'راجع الفكرة وحاول مرة أخرى.'});
 else el(main,'p','راجع الحل مع المعلم لتأكيد الإتقان.')})}}
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}};
sb.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){dirty=false;location.replace('student.html')}});
run(home);
