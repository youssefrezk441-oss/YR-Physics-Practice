import {createInsightsApi} from "./student-insights-api.js?v=20261201-video-demo";
import {number,format,percent,fraction,sources,resultOf,quizSummary,attendanceLabel,homeworkLabel,dateLabel} from "./student-insights-core.js?v=20261201-insights";

const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n};
const heading=(title,sub)=>{const n=el("div","yi-heading");n.append(el("h3","",title));if(sub)n.append(el("p","",sub));return n};
const btn=(text,action,cls="yi-button")=>{const b=el("button",cls,text);b.type="button";b.addEventListener("click",action);return b};
const cell=(label,value,sub)=>{const c=el("div","yi-stat");c.append(el("span","yi-label",label),el("strong","yi-number",value));if(sub)c.append(el("small","",sub));return c};
const stats=(items)=>{const g=el("div","yi-stats");g.append(...items.map(x=>cell(...x)));return g};
const note=(text,kind="")=>el("p","yi-note "+kind,text);
const safeRate=v=>Math.max(0,Math.min(100,number(v)??0));
function bar(rate){const b=el("div","yi-bar");if(number(rate)!==null){const f=el("span");f.style.width=safeRate(rate)+"%";b.append(f);b.setAttribute("role","progressbar");b.setAttribute("aria-valuemin","0");b.setAttribute("aria-valuemax","100");b.setAttribute("aria-valuenow",String(safeRate(rate)))}else b.classList.add("yi-unknown");return b}
function row(title,desc,value,tone=""){const r=el("div","yi-row"),t=el("div","yi-row-text");t.append(el("strong","",title));if(desc)t.append(el("small","",desc));r.append(t,el("span","yi-row-value "+tone,value));return r}
function panel(title,sub){const p=el("section","yi-panel");p.append(heading(title,sub));return p}
function chart(tests){
 const data=tests.map(resultOf),svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("viewBox","0 0 360 180");svg.setAttribute("role","img");svg.setAttribute("aria-label","منحنى نتائج الكويزات بالترتيب الزمني");svg.classList.add("yi-chart");
 const add=(tag,attrs,text)=>{const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!=null)n.textContent=text;svg.append(n);return n};
 const x=i=>data.length<=1?196:37+i*302/(data.length-1),y=v=>150-1.25*v;
 for(const v of [0,25,50,75,100]){add("line",{x1:35,y1:y(v),x2:344,y2:y(v),class:"yi-gridline"});add("text",{x:29,y:y(v)+4,"text-anchor":"end",class:"yi-axis"},String(v))}
 let segment=[];
 const flush=()=>{if(segment.length>1)add("polyline",{points:segment.map(p=>p.join(",")).join(" "),class:"yi-line"});segment=[]};
 for(let i=0;i<data.length;i++){if(data[i]==null){flush();continue}segment.push([x(i),y(data[i])])}flush();
 for(let i=0;i<data.length;i++)if(data[i]!=null){const dot=add("circle",{cx:x(i),cy:y(data[i]),r:4,class:tests[i].status==="absent"?"yi-absent-dot":"yi-dot"});const title=document.createElementNS(svg.namespaceURI,"title");title.textContent=(tests[i].test_name||"كويز")+" — "+percent(data[i]);dot.append(title)}
 add("text",{x:35,y:171,class:"yi-axis"},"1");if(data.length>1)add("text",{x:344,y:171,"text-anchor":"end",class:"yi-axis"},String(data.length));
 return svg;
}
function renderSummary(d){
 const m=d.metrics,items=sources(d.cycle,m),box=el("div","yi-stack");
 const p=panel("مكونات تقييم الاستعداد","الأرقام الرسمية من محرك التقييم نفسه.");
 for(const item of items){
  const x=el("div","yi-component"),head=el("div","yi-component-head");
  head.append(el("strong","",item.title),el("span","yi-number",item.points==null?percent(item.rate):fraction(item.points,item.weight)+" نقطة"));
  x.append(head,bar(item.rate),el("small","",item.rate==null?"بيانات غير مكتملة":percent(item.rate)+" من مستوى هذا المؤشر"));p.append(x);
 }
 if(items.some(x=>x.weight===null))p.append(note("لا تُعرض النقاط الموزونة إذا لم تكن قواعد الدورة مدعومة؛ المؤشرات الرسمية تُعرض كما هي."));
 else p.append(note("قد يظهر فرق طفيف بسبب تقريب النقاط. مؤشر الاستعداد في الأعلى هو القيمة الرسمية."));
 box.append(p);
 const gaps=items.filter(x=>x.gap!==null&&x.gap>.05).sort((a,b)=>b.gap-a.gap);
 if(!d.cycle.archived&&gaps.length){
  const g=panel("أين يتركز الفارق؟","مقارنة نظرية مع الدرجة الكاملة، وليست نقاطًا مضمونة الاسترداد.");
  for(const item of gaps){g.append(row(item.title,"الفارق عن الوزن الكامل",format(item.gap)+" نقطة","yi-warn"))}box.append(g);
 }
 if(d.comprehensive){const c=d.comprehensive,q=panel("الامتحان الشامل",c.title);
  q.append(stats([["الدرجة",fraction(c.score,c.max_score)],["النسبة",percent(c.percentage)]]));
  if(c.status==="awaiting_approval")q.append(note("النتيجة في انتظار الاعتماد."));
  else if(c.status==="absent")q.append(note("غياب مسجّل."));
  else if(c.percentage===null)q.append(note("لا توجد نتيجة معتمدة متاحة."));
  if(number(m.snapshot_final_score)!==null)q.append(row("النتيجة النهائية المؤرشفة","ثابتة بعد إغلاق الدورة",percent(m.snapshot_final_score)));
  box.append(q);
 }else box.append(note("لا يوجد امتحان شامل مرتبط بهذه الدورة حاليًا."));
 return box;
}
function renderAttendance(d){
 const m=d.metrics,box=el("div","yi-stack"),p=panel("الحضور وواجب الحصة","الأرقام المعتمدة لهذه الدورة فقط.");
 p.append(stats([["الحصص",format(m.total_sessions)],["الحضور",format(m.present),percent(m.attendance_rate)],["الغياب",format(m.absent)],["واجب الحصة",percent(m.homework_rate),format(m.homework_known)+" واجب محتسب"]]));
 if(number(m.homework_unknown)>0)p.append(note(format(m.homework_unknown)+" حالة واجب لم تُسجّل بعد؛ تُعرض حسب قاعدة التقييم المعتمدة.","yi-warn"));
 const sessions=Array.isArray(d.sessions)?d.sessions:[];
 const breakdown=new Map();
 for(const s of sessions.filter(s=>s.has_homework)){const k=homeworkLabel(s.homework_status);breakdown.set(k,(breakdown.get(k)||0)+1)}
 if(breakdown.size){const b=panel("حالات واجب الحصة","تفاصيل السجل، وليست معادلة جديدة للتقييم.");for(const [label,n] of breakdown)b.append(row(label,"",format(n)));box.append(p,b)}else box.append(p);
 const records=panel("سجل الحصص",d.cycle.archived?"السجلات التاريخية الحالية؛ قد تختلف عن التفاصيل وقت تجميد النتيجة.":"الحصص المرتبطة بالدورة المختارة.");
 if(!sessions.length)records.append(note("لا توجد تفاصيل حصص متاحة."));
 for(const s of sessions){let detail=dateLabel(s.session_date)+" · "+(s.has_homework?homeworkLabel(s.homework_status):"لا يوجد واجب");if(s.linked_book_homework&&s.has_homework)detail+=" · مرتبط بواجب كتاب";records.append(row(s.title||"الحصة "+format(s.session_number),detail,attendanceLabel(s.attendance),s.attendance==="absent"?"yi-danger":s.attendance==="present"?"yi-success":"yi-warn"))}
 box.append(records);return box;
}
function renderTests(d){
 const m=d.metrics,tests=Array.isArray(d.tests)?d.tests:[],q=quizSummary(tests),box=el("div","yi-stack");
 const p=panel("الكويزات في التقييم","النسبة الرسمية طبقًا لمرجع الدرجات المعتمد للدورة.");
 p.append(stats([["مؤشر الكويزات",percent(m.quiz_ratio)],["الدرجات المحتسبة",fraction(m.quiz_earned,m.quiz_possible)],["كويزات مسجلة",format(m.quiz_scored)],["غياب",format(m.quiz_absent)],["قيد التسجيل",format(m.quiz_pending)]]));box.append(p);
 const personal=panel("تطور نتائجك المسجلة",d.cycle.archived?"تحليل السجلات التاريخية المتاحة، وليس تعديلًا للنتيجة المؤرشفة.":"حصيلتك الشخصية في الكويزات المرتبطة بهذه الدورة؛ قد تختلف عن مؤشر التقييم.");
 personal.append(stats([["حصيلتك الشخصية",percent(q.personal),fraction(q.earned,q.possible)],["أفضل نتيجة",percent(q.best)],["أحدث نتيجة",percent(q.latest)]]));
 if(q.recorded){personal.append(chart(tests));personal.append(note("الغياب المسجل = صفر. الدرجات غير المسجلة تظهر كفجوة في المنحنى."))}
 else personal.append(note("لا توجد نتائج كافية لرسم منحنى."));
 box.append(personal);
 const records=panel("سجل الكويزات");if(!tests.length)records.append(note("لا توجد اختبارات مرتبطة بهذه الدورة."));
 for(const t of [...tests].reverse()){const pct=resultOf(t),status=t.status==="absent"?"غياب":pct===null?"قيد التسجيل":fraction(t.score,t.max_score)+" · "+percent(pct);records.append(row(t.test_name||"كويز",dateLabel(t.session_date),status,t.status==="absent"?"yi-danger":pct===null?"yi-warn":""))}
 box.append(records);
 if(d.comprehensive){const c=d.comprehensive,p=panel("الامتحان الشامل",c.title);p.append(stats([["الدرجة",fraction(c.score,c.max_score)],["النسبة",percent(c.percentage)]]));if(c.percentage===null)p.append(note(c.status==="awaiting_approval"?"في انتظار الاعتماد.":"لا توجد نتيجة معتمدة متاحة."));box.append(p)}
 return box;
}
function renderPlatform(d){
 const m=d.metrics,w=d.cycle.weights||{},modern=w.assessment_model==="chapter2_sources",box=el("div","yi-stack"),p=panel(modern?"ورش المنصة":"تدريبات المنصة","المؤشر الرسمي للدورة المختارة.");
 p.append(stats([["مؤشر التقييم",percent(m.platform_score)],["مكتمل",format(m.platform_completed)],[modern?"مرجع عدد الورش المحتسب":"التدريبات المحتسبة",format(modern?m.workshop_counted??m.platform_available:m.platform_available)],["الدرجات المحتسبة",fraction(m.platform_best_score_sum,m.platform_total_possible)]]));
 if(!modern)p.append(stats([["نسبة الإكمال",percent(m.platform_completion_rate)],["جودة التدريبات المكتملة",percent(m.platform_quality_ratio)]]));
 else p.append(note("ورشة لها أكثر من مسار تُحسب وفق قواعد الدورة بعد إكمال المسارات المطلوبة؛ عددها ليس عدد بطاقات المهام في الرئيسية."));
 box.append(p);
 if(w.online_homework!=null){const b=panel("واجبات الكتاب","إنجاز الواجبات ومؤشر التقييم قيمتان مختلفتان.");const sub=number(m.online_homework_submitted),available=number(m.online_homework_available),counted=number(m.online_homework_counted);
  b.append(stats([["المسلّم من المكلّف به",fraction(sub,available)],["إنجاز الواجبات المكلّف بها",percent(sub!==null&&available>0?sub/available*100:null)],["مرجع عدد التسليمات المحتسب",format(counted)],["مؤشر التقييم",percent(m.online_homework_rate)]]),note("مرجع التقييم يُحدده محرك الدورة، وقد يكون أقل من إجمالي الواجبات المتاحة. الدرجة العلمية ليست نسبة التسليم."));box.append(b)
 }
 if(!d.cycle.archived){const open=btn("افتح أنشطة المنصة",()=>{document.querySelector('[data-yr-go="learning"]')?.click()},"yi-button");box.append(open)}
 return box;
}
export function mountInsights(view){
 const api=createInsightsApi();let epoch=0,selected=null,activeTab="summary",catalog=[],detail=null,opened=false;
 let root=el("div","yi-root");root.id="yrInsightsRoot";root.setAttribute("dir","rtl");view.append(root);
 let css=document.querySelector('link[data-yr-insights-css]');if(!css){css=el("link");css.rel="stylesheet";css.href="./student-insights-v1.css?v=20261201-insights";css.dataset.yrInsightsCss="1";document.head.append(css)}
 const labels=[["summary","نظرة عامة"],["attendance","الالتزام"],["tests","الاختبارات"],["platform","المنصة"]];
 function selector(){
  const cycle=el("div","yi-selector");const label=el("label","","اختر الفصل أو دورة التقييم");label.htmlFor="yiCycle";
  const select=el("select");select.id="yiCycle";for(const c of catalog){const o=el("option","",c.title+(c.archived?" — مؤرشف":""));o.value=c.id;select.append(o)}select.value=selected;select.addEventListener("change",()=>loadDetail(select.value));
  cycle.append(label,select,btn("تحديث",()=>loadDetail(selected),"yi-quiet"));return cycle;
 }
 function status(text,retry){root.replaceChildren();if(catalog.length&&selected)root.append(selector());root.append(note(text));if(retry)root.append(btn("إعادة المحاولة",retry))}
 function render(){
  if(!opened||!detail)return;
  root.replaceChildren(selector());
  const d=detail,m=d.metrics,hero=el("section","yi-hero"),intro=el("div");intro.append(el("span","yi-kicker",d.cycle.archived?"نتيجة مؤرشفة":"التقييم الجاري"),el("h3","","مؤشر الاستعداد"),el("strong","yi-score",percent(m.readiness_score)),el("p","",m.readiness_score==null?"لم تكتمل بيانات التقييم الرسمية بعد.":d.cycle.archived?"نتيجة ثابتة محفوظة للدورة.":"مؤشر التقييم الرسمي، وليس نسبة إنجاز المهام."));
  const ring=el("div","yi-ring");ring.style.setProperty("--yi-progress",safeRate(m.readiness_score)+"%");if(number(m.readiness_score)===null)ring.classList.add("yi-unknown");ring.append(el("span","yi-number",percent(m.readiness_score)));hero.append(intro,ring);root.append(hero);
  if(d.details_source==="demo_only")root.append(note("بيانات عرض افتراضية — لا تُحتسب في أي تقييم أو لوحة شرف."));else if(d.cycle.archived)root.append(note("ملخص التقييم مجمّد؛ تفاصيل الحصص والاختبارات من السجلات التاريخية المتاحة."));
  else if(m.readiness_score==null){
   const why=[];if(number(m.quiz_pending)>0)why.push("درجات كويز قيد التسجيل");if(number(m.homework_unknown)>0)why.push("حالات واجب غير مسجلة");if(number(m.pending_platform_attempts)>0||number(m.pending_essay_answers)>0)why.push("مراجعات منصة معلقة");
   if(why.length)root.append(note(why.join(" · "),"yi-warn"));
  }
  const tabs=el("div","yi-tabs");tabs.setAttribute("role","tablist");
  for(const [id,text] of labels){const b=btn(text,()=>{activeTab=id;render();root.querySelector('[data-yi-tab="'+id+'"]')?.focus({preventScroll:true})},"yi-tab");b.dataset.yiTab=id;b.setAttribute("role","tab");b.setAttribute("aria-selected",String(activeTab===id));tabs.append(b)}root.append(tabs);
  const body=el("div","yi-tabbody");body.setAttribute("role","tabpanel");body.append(({summary:renderSummary,attendance:renderAttendance,tests:renderTests,platform:renderPlatform})[activeTab](d));root.append(body);
 }
 async function loadDetail(id){
  const ticket=++epoch;selected=id;detail=null;status("جاري تحميل بيانات الدورة…");
  try{const data=await api.detail(id);if(ticket!==epoch||!opened)return;detail=data;render()}
  catch(e){if(ticket===epoch&&opened)status("تعذر تحميل الدورة المختارة. لم يتم عرض بيانات دورة أخرى بدلًا منها.",()=>loadDetail(id))}
 }
 async function open(){
  opened=true;view.classList.add("yrInsightsActive");view.querySelector(":scope > .studentSubGrid")?.setAttribute("hidden","");api.reset();const ticket=++epoch;selected=null;detail=null;catalog=[];activeTab="summary";status("جاري تحميل دورات التقييم…");
  try{const data=await api.catalog();if(ticket!==epoch||!opened)return;catalog=Array.isArray(data.cycles)?data.cycles:[];if(!catalog.length){status("لا توجد دورات تقييم متاحة لحسابك حاليًا.",open);return}await loadDetail(catalog[0].id)}
  catch(e){if(ticket===epoch&&opened)status("تعذر تحميل المؤشرات. حاول مرة أخرى؛ بقية المنصة تعمل بشكل مستقل.",open)}
 }
 function close(){opened=false;epoch++;api.reset();selected=null;detail=null;catalog=[];root.replaceChildren();view.classList.remove("yrInsightsActive");view.querySelector(":scope > .studentSubGrid")?.removeAttribute("hidden")}
 return {open,close};
}
