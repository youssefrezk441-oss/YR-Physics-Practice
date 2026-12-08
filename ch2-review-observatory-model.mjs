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

 // Mapping from published metadata, documented previews and exact live part IDs. Unknown parts are never guessed.
const ideaMaps={"flux-v1":{"B003-1":"الفيض وكثافة الفيض","K004-1":"الفيض وكثافة الفيض","B099-1":"الزوايا والمقارنة","B008-1":"الزوايا والمقارنة","B004-1":"الزوايا والمقارنة","K055-1":"الزوايا والمقارنة","B011-1":"المساحة وإعادة التشكيل","K067-1":"المساحة وإعادة التشكيل","K062-1":"المساحة وإعادة التشكيل","B002-1":"دوران الملف ومحوره","K002-1":"دوران الملف ومحوره","B014-1":"دوران الملف ومحوره","B014-2":"دوران الملف ومحوره","B007-1":"التغير في الفيض","K034-1":"التغير في الفيض","B009-1":"التغير في الفيض","B009-2":"التغير في الفيض","B009-3":"التغير في الفيض","K029-1":"العلاقات البيانية والميل","B006-1":"العلاقات البيانية والميل","K066-1":"العلاقات البيانية والميل","B015-1":"منحنيات الفيض أثناء الدوران","K006-1":"منحنيات الفيض أثناء الدوران","K008-1":"منحنيات الفيض أثناء الدوران","B010-1":"حركة الملف خلال منطقة المجال","B012-1":"حركة الملف خلال منطقة المجال"},"ch2-review-wire":{"wire-01-1":"شكل المجال واتجاهه","wire-02-1":"شكل المجال واتجاهه","wire-03-1":"قانون السلك والعوامل","wire-04-1":"قانون السلك والعوامل","wire-05-1":"قانون السلك والعوامل","wire-06-1":"قانون السلك والعوامل","wire-07-1":"قانون السلك والعوامل","wire-08-1":"المسافة العمودية","wire-09-1":"المسافة العمودية","wire-10-1":"العلاقات البيانية والميل","wire-11-1":"العلاقات البيانية والميل","wire-12-1":"العلاقات البيانية والميل","wire-13-1":"العلاقات البيانية والميل","wire-14-1":"العلاقات البيانية والميل","wire-15-1":"محصلة سلكين","wire-16-1":"محصلة سلكين","wire-17-1":"محصلة سلكين","wire-18-1":"محصلة سلكين","wire-19-1":"نقطة التعادل","wire-20-1":"نقطة التعادل","wire-21-1":"نقطة التعادل","wire-22-1":"نقطة التعادل","wire-23-1":"نقطة التعادل","wire-24-1":"المجال الخارجي","wire-25-1":"المجال الخارجي","wire-26-1":"تركيب مجالات مختلفة الاتجاه","wire-27-1":"تركيب مجالات مختلفة الاتجاه","wire-28-1":"تركيب مجالات مختلفة الاتجاه","wire-29-1":"تحريك السلك ودورانه","wire-30-1":"تحريك السلك ودورانه","wire-30-2":"تحريك السلك ودورانه","wire-31-1":"تحريك السلك ودورانه","wire-32-1":"محصلة عدة أسلاك","wire-33-1":"الربط بالفصل الأول","wire-34-1":"الربط بالفصل الأول","wire-35-1":"الربط بالفصل الأول"},"ch2-review-circular":{"1.1":"شكل المجال والقطبية","2.1":"شكل المجال والقطبية","3.1":"كثافة الفيض عند المركز","4.1":"كثافة الفيض عند المركز","5.1":"كثافة الفيض عند المركز","6.1":"كثافة الفيض عند المركز","7.1":"العلاقات البيانية والميل","8.1":"العلاقات البيانية والميل","9.1":"العلاقات البيانية والميل","10.1":"إعادة اللف وقص اللفات","11.1":"إعادة اللف وقص اللفات","12.1":"إعادة اللف وقص اللفات","13.1":"المجال عند مركز القوس","14.1":"المجال عند مركز القوس","15.1":"المجال عند مركز القوس","16.1":"محصلة حلقتين في مستوى واحد","17.1":"محصلة حلقتين في مستوى واحد","18.1":"محصلة حلقتين في مستوى واحد","19.1":"محصلة مجالين بعد الدوران","19.2":"محصلة مجالين بعد الدوران","19.3":"محصلة مجالين بعد الدوران","20.1":"محصلة مجالين بعد الدوران","21.1":"الحلقة أو القوس في مجال خارجي","22.1":"الحلقة أو القوس في مجال خارجي","23.1":"الحلقة أو القوس في مجال خارجي","24.1":"الحلقة أو القوس في مجال خارجي","25.1":"الملف الدائري مع السلك المستقيم","26.1":"الملف الدائري مع السلك المستقيم","27.1":"الملف الدائري مع السلك المستقيم","28.1":"الملف الدائري مع السلك المستقيم","29.1":"الملف الدائري مع السلك المستقيم","30.1":"الملف الدائري مع السلك المستقيم"},"ch2-review-solenoid":{"1.1":"المجال والقطبية","2.1":"المجال والقطبية","3.1":"القانون والرسوم البيانية","4.1":"القانون والرسوم البيانية","5.1":"القانون والرسوم البيانية","6.1":"تغيير تباعد اللفات وإعادة اللف","7.1":"تغيير تباعد اللفات وإعادة اللف","8.1":"قص جزء من الملف","9.1":"قص جزء من الملف","10.1":"محصلة اللولبي والسلك المستقيم","11.1":"محصلة اللولبي والسلك المستقيم"},"ch2-review-torque":{"1":"منشأ الازدواج ومحور الدوران","2":"منشأ الازدواج ومحور الدوران","3":"زاوية المستوى وزاوية العمودي","4":"زاوية المستوى وزاوية العمودي","5":"زاوية المستوى وزاوية العمودي","6":"زاوية المستوى وزاوية العمودي","7":"عزم ثنائي القطب واتجاهه","8":"عزم ثنائي القطب واتجاهه","9":"عزم ثنائي القطب واتجاهه","10":"عزم ثنائي القطب واتجاهه","11":"عزم ثنائي القطب واتجاهه","12":"تغير العزم أثناء الدوران","13":"تغير العزم أثناء الدوران","14":"ميل الخطوط المستقيمة","15":"ميل الخطوط المستقيمة","16":"الربط بين الفيض والعزم","17":"الربط بين الفيض والعزم","18":"الربط بين الفيض والعزم","19":"مساحة اللفة وإعادة لف السلك","20":"مساحة اللفة وإعادة لف السلك","21":"مساحة اللفة وإعادة لف السلك","22":"حساب التيار قبل العزم"},"ch2-review-galvanometer":{"1":"تركيب الجلفانومتر والصفر في المنتصف","2":"تركيب الجلفانومتر والصفر في المنتصف","3":"المجال الشعاعي وزاويتا θ و α","4":"المجال الشعاعي وزاويتا θ و α","5":"من بدء الحركة إلى الاتزان","6":"من بدء الحركة إلى الاتزان","7":"من بدء الحركة إلى الاتزان","8":"الحساسية وانتظام التدريج","9":"الحساسية وانتظام التدريج","10":"العوامل المؤثرة في الحساسية","11":"العوامل المؤثرة في الحساسية","12":"العوامل المؤثرة في الحساسية","13":"قراءة التدريج والمقارنة بين الأجهزة","14":"قراءة التدريج والمقارنة بين الأجهزة","15":"قراءة التدريج والمقارنة بين الأجهزة","16":"قراءة التدريج والمقارنة بين الأجهزة","17":"الجلفانومتر في الدائرة الكهربية","18":"الجلفانومتر في الدائرة الكهربية"},"ch2-review-ammeter":{"1":"تركيب الأميتر وتوزيع التيار","2":"تركيب الأميتر وتوزيع التيار","3":"تغيير المجزئ ومدى الأميتر","4":"تغيير المجزئ ومدى الأميتر","5":"مقاومة الأميتر وتأثيرها في الدائرة","6":"مقاومة الأميتر وتأثيرها في الدائرة","7":"مقاومة الأميتر وتأثيرها في الدائرة","8":"الحساسية عند ثبات التيار الكلي","9":"الحساسية عند ثبات التيار الكلي","10":"الحساسية عند ثبات التيار الكلي","11":"استنتاج المجزئ من نسبة الحساسية","12":"استنتاج المجزئ من نسبة الحساسية","13":"استنتاج المجزئ من نسبة الحساسية","14":"قراءة التدريج قبل نهاية المدى","15":"قراءة التدريج قبل نهاية المدى","16":"قراءة التدريج قبل نهاية المدى","17":"الرسوم البيانية والميل","18":"الرسوم البيانية والميل","19":"الرسوم البيانية والميل","20":"الرسوم البيانية والميل","21":"المفاتيح والأميتر متعدد المدى","22":"المفاتيح والأميتر متعدد المدى"},"ch2-review-voltmeter":{"1":"تركيب الفولتميتر وتوزيع فرق الجهد","2":"تركيب الفولتميتر وتوزيع فرق الجهد","3":"تركيب الفولتميتر وتوزيع فرق الجهد","4":"حساب مضاعف الجهد ومدى القياس","5":"حساب مضاعف الجهد ومدى القياس","6":"تغيير المدى واستبدال المضاعف","7":"تغيير المدى واستبدال المضاعف","8":"تغيير المدى واستبدال المضاعف","9":"تغيير المدى واستبدال المضاعف","10":"المضاعفات المركبة والمفاتيح","11":"المضاعفات المركبة والمفاتيح","12":"دلالة القسم وانحراف المؤشر","13":"دلالة القسم وانحراف المؤشر","14":"دلالة القسم وانحراف المؤشر","15":"العلاقات البيانية والميل","16":"العلاقات البيانية والميل","17":"العلاقات البيانية والميل","18":"الحساسية ودقة القياس وتأثير التوصيل","19":"الحساسية ودقة القياس وتأثير التوصيل","20":"الحساسية ودقة القياس وتأثير التوصيل","21":"الحساسية ودقة القياس وتأثير التوصيل","22":"التحويل بين الأميتر والفولتميتر"},"ch2-review-magnetic-force":{"1-1":"منشأ القوة المغناطيسية وتحديد الاتجاه","2-1":"منشأ القوة المغناطيسية وتحديد الاتجاه","3-1":"منشأ القوة المغناطيسية وتحديد الاتجاه","4-1":"منشأ القوة المغناطيسية وتحديد الاتجاه","5-1":"قانون القوة وحالاتها","6-1":"قانون القوة وحالاتها","7-1":"قانون القوة وحالاتها","8-1":"قانون القوة وحالاتها","9-1":"قانون القوة وحالاتها","10-1":"العلاقات البيانية والميل","11-1":"العلاقات البيانية والميل","12-1":"العلاقات البيانية والميل","13-1":"العلاقات البيانية والميل","14-1":"العلاقات البيانية والميل","15-1":"زاوية الميل ودوران السلك","16-1":"زاوية الميل ودوران السلك","17-1":"زاوية الميل ودوران السلك","18-1":"القوة على الأسلاك المنكسرة والمنحنية","19-1":"القوة على الأسلاك المنكسرة والمنحنية","19-2":"القوة على الأسلاك المنكسرة والمنحنية","19-3":"القوة على الأسلاك المنكسرة والمنحنية","20-1":"القوة على الأسلاك المنكسرة والمنحنية","21-1":"طول الجزء المعرض للمجال والإسقاط","22-1":"طول الجزء المعرض للمجال والإسقاط","23-1":"الوزن والاتزان والحركة","24-1":"الوزن والاتزان والحركة","25-1":"الوزن والاتزان والحركة","25-2":"الوزن والاتزان والحركة","26-1":"الوزن والاتزان والحركة","27-1":"الربط بالدوائر الكهربية والقص والسحب","28-1":"الربط بالدوائر الكهربية والقص والسحب","29-1":"الربط بالدوائر الكهربية والقص والسحب","30-1":"الربط بالدوائر الكهربية والقص والسحب"},"ch2-review-mutual-force":{"rev06-q01":"منشأ القوة المغناطيسية والتجاذب والتنافر","rev06-q02":"منشأ القوة المغناطيسية والتجاذب والتنافر","rev06-q03":"منشأ القوة المغناطيسية والتجاذب والتنافر","rev06-q04":"مقدار القوة والقوة لوحدة الأطوال","rev06-q05":"مقدار القوة والقوة لوحدة الأطوال","rev06-q06":"مقدار القوة والقوة لوحدة الأطوال","rev06-q07":"مقدار القوة والقوة لوحدة الأطوال","rev06-q08":"مقدار القوة والقوة لوحدة الأطوال","rev06-q09":"طول الجزء المتقابل","rev06-q10":"طول الجزء المتقابل","rev06-q11":"طول الجزء المتقابل","rev06-q12":"النسب والعلاقات البيانية وتحريك الأسلاك","rev06-q13":"النسب والعلاقات البيانية وتحريك الأسلاك","rev06-q14":"النسب والعلاقات البيانية وتحريك الأسلاك","rev06-q15":"الربط بالدوائر الكهربية","rev06-q16":"الربط بالدوائر الكهربية","rev06-q17":"محصلة القوى بين ثلاثة أسلاك أو أكثر","rev06-q18":"محصلة القوى بين ثلاثة أسلاك أو أكثر","rev06-q19":"محصلة القوى بين ثلاثة أسلاك أو أكثر","rev06-q20":"محصلة القوى بين ثلاثة أسلاك أو أكثر","rev06-q21":"محصلة القوى بين ثلاثة أسلاك أو أكثر","rev06-q22":"محصلة القوى بين ثلاثة أسلاك أو أكثر","rev06-q23":"محصلة القوى بين ثلاثة أسلاك أو أكثر","rev06-q24":"انعدام القوة والربط بمحصلة كثافة الفيض","rev06-q25":"انعدام القوة والربط بمحصلة كثافة الفيض","rev06-q26":"انعدام القوة والربط بمحصلة كثافة الفيض","rev06-q27":"انعدام القوة والربط بمحصلة كثافة الفيض","rev06-q28":"انعدام القوة والربط بمحصلة كثافة الفيض","rev06-q29":"القوة المتبادلة في وجود مجال خارجي","rev06-q30":"القوة المتبادلة في وجود مجال خارجي","rev06-q31":"القوة المتبادلة في وجود مجال خارجي","rev06-q32":"القوة المتبادلة في وجود مجال خارجي","rev06-q33":"القوة المتبادلة في وجود مجال خارجي","rev06-q34":"القوة بين سلك مستقيم وإطار","rev06-q35":"القوة بين سلك مستقيم وإطار","rev06-q36":"القوة بين سلك مستقيم وإطار","rev06-q37":"الاتزان تحت تأثير الوزن والقوة المغناطيسية","rev06-q38":"الاتزان تحت تأثير الوزن والقوة المغناطيسية"},"ch2-review-ohmmeter":{"10":"من التيار إلى المقاومة","11":"قراءة التدريج المزدوج","12":"قراءة التدريج المزدوج","13":"قراءة التدريج المزدوج","14":"قراءة التدريج المزدوج","15":"الأوميتر وشبكات المقاومات","16":"الأوميتر وشبكات المقاومات","17":"الأوميتر وشبكات المقاومات","18":"الأوميتر وشبكات المقاومات","19":"البطارية وإعادة المعايرة","20":"منحنيات الأوميتر والميل","21":"منحنيات الأوميتر والميل","22":"منحنيات الأوميتر والميل","01":"دائرة الأوميتر وصفر الأوم","02":"دائرة الأوميتر وصفر الأوم","03":"بناء الأوميتر وضبطه","04":"بناء الأوميتر وضبطه","05":"بناء الأوميتر وضبطه","06":"بناء الأوميتر وضبطه","07":"من التيار إلى المقاومة","08":"من التيار إلى المقاومة","09":"من التيار إلى المقاومة"}};
export function ideaFor(slug,id){if(!Object.hasOwn(ideaMaps,slug))return null;const map=ideaMaps[slug];return Object.hasOwn(map,id)?map[id]:null;}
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


// Rankings use immutable submitted first scores, never the average of completed workshops.
// Competition ranking: 1, 1, 3. Unsubmitted students have no place.
export function rankStudents(students,attempts,workshops,metric='first'){
 const available=new Set(workshops.map(w=>w.slug)), maxPoints=sum(workshops,'points');
 const grouped=new Map(students.map(s=>[s.id,[]]));
 for(const a of attempts)if(a.submitted&&available.has(a.slug)&&grouped.has(a.student))grouped.get(a.student).push(a);
 const rows=students.map(s=>{
  const submitted=grouped.get(s.id),firstScore=sum(submitted,'first'),masteredScore=sum(submitted,'mastered'),attemptedPoints=sum(submitted,'points'),submissions=submitted.length;
  const gainPoints=masteredScore-firstScore;
  const numerator=metric==='mastery'?masteredScore:metric==='completion'?submissions:metric==='gain'?gainPoints:firstScore;
  const denominator=metric==='gain'?attemptedPoints:1;
  return {...s,firstScore,masteredScore,attemptedPoints,submissions,maxPoints,gainPoints,numerator,denominator};
 }).filter(s=>s.submissions>0&&s.denominator>0);
 const compare=(a,b)=>b.numerator*a.denominator-a.numerator*b.denominator;
 rows.sort((a,b)=>compare(a,b)||String(a.name||'').localeCompare(String(b.name||''),'ar')||String(a.id).localeCompare(String(b.id)));
 let rank=0;
 return rows.map((s,i)=>{if(i===0||compare(rows[i-1],s)!==0)rank=i+1;return {...s,rank}});
}
export function rankIndex(students,attempts,workshops){
 const global=new Map(rankStudents(students,attempts,workshops).map(s=>[s.id,s]));
 const groups=new Map();
 for(const group of new Set(students.map(s=>s.group))){
  const cohort=students.filter(s=>s.group===group);
  for(const s of rankStudents(cohort,attempts,workshops))groups.set(s.id,s.rank);
 }
 return {global,groups};
}


// Participation sections describe the selected workshop scope, not the global official rank.
// The visible profiles are already filtered by group, workshop, search and participation state.
export function rankingParticipation(profiles){
 const byName=(a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar')||String(a.id).localeCompare(String(b.id));
 const draft=profiles.filter(s=>status(s)==='draft').sort((a,b)=>String(b.last||'').localeCompare(String(a.last||''))||byName(a,b));
 const none=profiles.filter(s=>status(s)==='none').sort(byName);
 const submitted=profiles.filter(s=>status(s)==='submitted');
 return {draft,none,submitted,total:profiles.length};
}

// Display order only: participation first, then weighted first-attempt performance.
// Do not mutate filtered profiles or change official competition ranks.
export function matrixParticipationOrder(profiles){
 const draftAnswers=s=>sum(s.rows.filter(a=>!a.submitted),'answered');
 return [...profiles].sort((a,b)=>
  b.submissions-a.submissions||
  (b.first??-1)-(a.first??-1)||
  b.rows.length-a.rows.length||
  draftAnswers(b)-draftAnswers(a)||
  String(a.name||'').localeCompare(String(b.name||''),'ar')||
  String(a.id).localeCompare(String(b.id))
 );
}
