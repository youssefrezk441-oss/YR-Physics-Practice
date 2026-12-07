export const ratio=(n,d)=>d>0?n/d*100:null;
export const pct=n=>n==null?'—':n.toFixed(1)+'%';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const titles={'flux-v1':'الفيض المغناطيسي','ch2-review-wire':'السلك المستقيم','ch2-review-circular':'الملف الدائري','ch2-review-solenoid':'الملف اللولبي','ch2-review-magnetic-force':'القوة المغناطيسية','ch2-review-mutual-force':'القوة المتبادلة','ch2-review-torque':'عزم الازدواج','ch2-review-galvanometer':'الجلفانومتر','ch2-review-ammeter':'الأميتر','ch2-review-voltmeter':'الفولتميتر','ch2-review-ohmmeter':'الأوميتر'};
export const title=w=>titles[w.slug]||w.slug;
export const sum=(rows,k)=>rows.reduce((a,x)=>a+(Number(x[k])||0),0);
export function metrics(students,attempts,workshops){
 const submitted=attempts.filter(x=>x.submitted), started=new Set(attempts.map(x=>x.student)), done=new Set(submitted.map(x=>x.student));
 const points=sum(submitted,'points'),first=ratio(sum(submitted,'first'),points),mastered=ratio(sum(submitted,'mastered'),points);
 return {eligible:students.length,started:started.size,done:done.size,draft:started.size-done.size,none:students.length-started.size,submissions:submitted.length,points,first,mastered,gain:first==null?null:mastered-first,full:submitted.filter(x=>x.points>0&&x.mastered===x.points).length,available:workshops.length,completion:ratio(submitted.length,students.length*workshops.length)};
}
export function studentMetrics(s,attempts,workshops){
 const rows=attempts.filter(x=>x.student===s.id), m=metrics([s],rows,workshops);
 return {...s,...m,rows,last:rows.map(x=>x.updated_at).sort().at(-1)||null,overdue:workshops.filter(w=>Date.now()-Date.parse(w.published_at)>72*3600000&&!rows.some(a=>a.slug===w.slug&&a.submitted)).length};
}
export function questionMetrics(attempts){
 const map=new Map();
 for(const a of attempts.filter(x=>x.submitted))for(const q of a.questions||[]){
 const key=a.slug+'|'+q.id;let v=map.get(key);if(!v){v={slug:a.slug,id:q.id,n:0,correct:0,repaired:0,wrong:0,blank:0,initialBlank:0};map.set(key,v)}v.n++;if(['correct','repaired','wrong','blank'].includes(q.status))v[q.status]++;if(q.initial_blank)v.initialBlank++;
 }
 return [...map.values()].map(q=>({...q,error:ratio(q.n-q.correct,q.n),remaining:ratio(q.wrong+q.blank,q.n)})).sort((a,b)=>b.error-a.error||b.n-a.n||a.id.localeCompare(b.id,undefined,{numeric:true}));
}
export function status(s){return !s.started?'none':!s.done?'draft':'submitted'}
export function matches(s,state){return state==='all'||state===status(s)||state==='low'&&s.first!=null&&s.first<70||state==='full'&&s.submissions>0&&s.full===s.submissions}
export const date=s=>s?new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',dateStyle:'medium',timeStyle:'short'}).format(new Date(s)):'—';

 // REV01: source image IDs, matched directly to the documented workshop register.
 // Do not infer an idea from ordinal question numbers in other workshops.
const fluxIdeas=[
 ['الفيض وكثافة الفيض',['Q003','B004']],
 ['الزوايا والمقارنة',['Q099','Q004','Q008','B055']],
 ['المساحة وإعادة التشكيل',['Q011','B062','B067']],
 ['دوران الملف ومحوره',['Q002','Q014','B002']],
 ['التغير في الفيض',['Q007','Q009','B034']],
 ['العلاقات البيانية والميل',['Q006','B029','B066']],
 ['منحنيات الفيض أثناء الدوران',['Q015','B006','B008']],
 ['حركة الملف خلال منطقة المجال',['Q010','Q012']]
];
export function ideaFor(slug,id){
 if(slug!=='flux-v1')return null;
 const match=String(id).match(/^([BQ][0-9]{3})-[0-9]+$/);
 return match?fluxIdeas.find(x=>x[1].includes(match[1]))?.[0]||null:null;
}
export function ideaMetrics(qs){
 const map=new Map();
 for(const q of qs){
  const name=ideaFor(q.slug,q.id);if(!name)continue;
  const key=q.slug+'|'+name;let v=map.get(key);
  if(!v){v={slug:q.slug,name,items:0,n:0,correct:0,repaired:0,wrong:0,blank:0};map.set(key,v)}
  v.items++;for(const k of ['n','correct','repaired','wrong','blank'])v[k]+=q[k];
 }
 return [...map.values()].map(v=>({...v,error:ratio(v.n-v.correct,v.n),remaining:ratio(v.wrong+v.blank,v.n)})).sort((a,b)=>b.error-a.error||b.n-a.n);
}
