import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.105.0/+esm';
import {loadAdminAccess} from './admin-access.js';
import {ratio,pct,esc,title,titles,metrics,studentMetrics,questionMetrics,ideaMetrics,status,matches,date,rankStudents,rankIndex,sum,rankingParticipation,matrixParticipationOrder} from './ch2-review-observatory-model.mjs?v=20261208-matrix-order';
const sb=createClient('https://ltjdhconuiqblxfjzpzj.supabase.co','sb_publishable_-7SIdrqTmUibqpA7mXXrgg_SHz9EJRr',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id), E=esc;
let data=null, tab='overview', selected=null, busy=false, generation=0, owner=null, timer=null, sort='priority', rankMetric='first', ranks=null;
const stateLabels={none:'لا تقدم مسجل',draft:'بدأ ولم يسلم',submitted:'سلّم'};
const statusLabels={correct:'صحيح من البداية',repaired:'تم التصحيح',wrong:'خطأ لم يصحح',blank:'دون إجابة'};
const wname=slug=>titles[slug]||slug;
const rowStatus=s=>'<span class="pill '+(status(s)==='submitted'?'ok':status(s)==='draft'?'warn':'')+'">'+stateLabels[status(s)]+'</span>';
const td=(v)=>'<td>'+v+'</td>', tr=xs=>'<tr>'+xs.map(td).join('')+'</tr>';
const table=(headers,rows,cls='')=>'<div class="table-wrap"><table class="'+cls+'"><thead><tr>'+headers.map(x=>'<th scope="col">'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
const btn=(action,value,label,cls='link')=>'<button class="'+cls+'" data-action="'+action+'" data-value="'+E(value)+'">'+E(label)+'</button>';
const panel=(label,body,sub='')=>'<section class="panel"><h2>'+E(label)+'</h2>'+(sub?'<p class="sub">'+E(sub)+'</p>':'')+body+'</section>';
const empty=msg=>'<div class="empty">'+E(msg)+'</div>';
const kpi=(label,value,sub='',cls='')=>'<article class="kpi '+cls+'"><div class="small">'+E(label)+'</div><div class="value">'+E(value)+'</div><div class="sub">'+E(sub)+'</div></article>';
const number=n=>String(n);
const gain=n=>n==null?'—':(n>0?'+':'')+n.toFixed(1)+' نقطة';
const bar=(a,b,total)=>'<div class="track" role="img" aria-label="'+E(a+' تسليم، '+b+' مسودة من '+total)+'"><span class="green" style="width:'+((ratio(a,total)||0))+'%"></span><span class="orange" style="width:'+((ratio(b,total)||0))+'%"></span></div>';
const metricRow=(label,m)=>'<div class="bar-row"><div class="bar-label"><strong>'+E(label)+'</strong><span>'+m.done+' / '+m.eligible+'</span></div>'+bar(m.done,m.draft,m.eligible)+'</div>';
const scoreBar=(label,value,cls)=>'<div class="bar-row"><div class="bar-label"><span>'+E(label)+'</span><strong>'+pct(value)+'</strong></div><div class="track"><span class="'+cls+'" style="width:'+(value||0)+'%"></span></div></div>';
const legend='<div class="legend"><span><b class="green"></b>سلّم</span><span><b class="orange"></b>تقدم دون تسليم</span><span><b class="gray"></b>لا تقدم</span></div>';
function opts(el,values,all){const old=el.value;el.replaceChildren(new Option(all,'all'));for(const [v,l] of values)el.add(new Option(l,v));if([...el.options].some(o=>o.value===old))el.value=old}
function filter(){
 const ws=data.workshops.filter(w=>$('workshop').value==='all'||w.slug===$('workshop').value), wset=new Set(ws.map(w=>w.slug)), term=$('search').value.trim().toLocaleLowerCase();
 const base=data.students.filter(s=>($('group').value==='all'||s.group===$('group').value)&&(!term||String(s.name).toLocaleLowerCase().includes(term)||String(s.id).toLocaleLowerCase().includes(term)));
 const relevant=data.attempts.filter(a=>wset.has(a.slug));
 const students=base.filter(s=>matches(studentMetrics(s,relevant,ws),$('state').value)), ids=new Set(students.map(s=>s.id));
 return {students,ws,attempts:relevant.filter(a=>ids.has(a.student)),profiles:students.map(s=>studentMetrics(s,relevant,ws))};
}
function overview(f){
 const m=metrics(f.students,f.attempts,f.ws), overdue=f.profiles.filter(s=>s.overdue>0), weak=f.profiles.filter(s=>s.first!=null&&s.first<70);
 const rows=f.ws.map(w=>{const v=metrics(f.students,f.attempts.filter(a=>a.slug===w.slug),[w]);return metricRow(title(w),v)});
 const qs=questionMetrics(f.attempts).filter(q=>q.n>=5&&q.error>=40);
 return '<div class="grid">'+[
 kpi('الطلاب في النطاق',m.eligible,m.available+' ورش منشورة في النطاق'),
 kpi('طلاب سجلوا تقدمًا',m.started,pct(ratio(m.started,m.eligible))+' من الطلاب'),
 kpi('طلاب سلّموا',m.done,pct(ratio(m.done,m.eligible))+' من الطلاب','good'),
 kpi('التسليمات',m.submissions,'من '+m.eligible*m.available+' فرصة'),
 kpi('متوسط أول محاولة',pct(m.first),'موزون بالدرجات المسلمة'),
 kpi('متوسط الإتقان',pct(m.mastered),'بعد تصحيح الأخطاء','good'),
 kpi('فجوة التحسن',gain(m.gain),m.full+' تسليمات بإتقان كامل','gold'),
 kpi('إكمال الفرص',pct(m.completion),'التسليمات / فرص الطلاب والورش')
 ].join('')+'</div><section class="panel section-head"><div><h2>سباق مراجعة الفصل الثاني</h2><p class="sub">المراكز الرسمية العامة وداخل المجموعات والورش</p></div>'+btn('tab','rankings','عرض ترتيب الطلاب','primary')+'</section><div class="columns">'+panel('المشاركة حسب الورشة',legend+rows.join(''),'الشرائط من إجمالي الطلاب في النطاق')+panel('الأداء والتدخل',scoreBar('أول محاولة',m.first,'blue')+scoreBar('الإتقان',m.mastered,'green')+
 '<div class="alert"><strong>'+m.none+' طالبًا بلا تقدم محفوظ</strong>لا يعني ذلك أنهم لم يزوروا الورش. '+btn('state','none','عرض الطلاب')+'</div>'+
 '<div class="alert"><strong>'+m.draft+' طالبًا بدأوا ولم يسلموا</strong>'+btn('state','draft','قائمة الاستكمال')+'</div>'+
 '<div class="alert"><strong>'+weak.length+' طالبًا أقل من 70% في المحاولة الأولى</strong>'+btn('state','low','قائمة الدعم العلمي')+'</div>'+
 '<div class="alert"><strong>'+overdue.length+' طالبًا لديهم ورشة غير مسلمة عمرها أكثر من 72 ساعة</strong>مؤشر متابعة أولي، وليس موعدًا إلزاميًا.</div>'+
 '<div class="alert"><strong>'+qs.length+' سؤالًا بنسبة خطأ أولي 40% فأكثر وعينة 5 على الأقل</strong>'+btn('tab','questions','تحليل الأسئلة')+'</div>')+'</div>';
}
function workshops(f){return panel('أداء الورش',table(['الورشة','النشر (القاهرة)','الأفكار / الدرجات','تقدم','سلّم','مسودة','التسليم','أول محاولة','الإتقان','التحسن','إتقان كامل'],f.ws.map(w=>{let m=metrics(f.students,f.attempts.filter(a=>a.slug===w.slug),[w]);return tr([btn('workshop',w.slug,title(w)),E(date(w.published_at)),w.ideas+' / '+w.points,m.started,m.done,m.draft,pct(ratio(m.done,m.eligible)),pct(m.first),pct(m.mastered),gain(m.gain),m.full])})), 'اضغط على الورشة لتطبيق فلترها. الدرجات من التسليمات فقط.')}
function groups(f){
 const groups=[...new Set(f.students.map(s=>s.group))].sort();
 return panel('مقارنة المجموعات',table(['المجموعة','الطلاب','تقدم','سلّم','نسبة التسليم','التسليمات','أول محاولة','الإتقان','التحسن'],groups.map(g=>{const students=f.students.filter(s=>s.group===g),ids=new Set(students.map(s=>s.id)),m=metrics(students,f.attempts.filter(a=>ids.has(a.student)),f.ws);return tr([btn('group',g,g),m.eligible,m.started,m.done,pct(ratio(m.done,m.eligible)),m.submissions,pct(m.first),pct(m.mastered),gain(m.gain)])})), 'اختيار المجموعة يطبق الفلتر على جميع أقسام المرصد.');
}
const rankLabel=n=>n==null?'—':(n===1?'🥇 ':n===2?'🥈 ':n===3?'🥉 ':'')+n;
function rankings(f){
 const cohort=data.students.filter(s=>$('group').value==='all'||s.group===$('group').value);
 const visible=new Set(f.students.map(s=>s.id));
 const ranked=rankStudents(cohort,data.attempts,f.ws,rankMetric);
 const rows=ranked.filter(s=>visible.has(s.id));
 const participation=rankingParticipation(f.profiles);
 const max=sum(f.ws,'points'), scope=($('group').value==='all'?'كل المجموعات':$('group').value)+' · '+(f.ws.length===1?title(f.ws[0]):'كل الورش');
 const controls='<div class="section-head"><strong>'+E(scope)+'</strong><div><label for="rankMetric">نوع الترتيب: </label><select id="rankMetric">'+[['first','الحل المستقل (المركز الرسمي)'],['mastery','الإتقان التراكمي'],['completion','عدد الورش المسلّمة'],['gain','التحسن في الورش المسلّمة']].map(([v,l])=>'<option value="'+v+'" '+(rankMetric===v?'selected':'')+'>'+E(l)+'</option>').join('')+'</select></div></div>';
 const top=ranked.slice(0,3).filter(s=>visible.has(s.id));
 const unrankedTable=(students,isDraft)=>students.length?table(['المركز في النطاق','الطالب','المجموعة','الحالة في النطاق','ورش بدأها','ورش سلّمها','الإجابات المحفوظة','آخر تحديث','المركز العام الرسمي','مركز المجموعة الرسمي'],students.map(s=>tr(['—',btn('student',s.id,s.name||s.id),E(s.group),rowStatus(s),s.rows.length,s.submissions+' / '+f.ws.length,isDraft?E(sum(s.rows,'answered')+' / '+sum(s.rows,'points')):'—',E(date(s.last)),E(rankLabel(ranks.global.get(s.id)?.rank)),E(rankLabel(ranks.groups.get(s.id)))]))):empty('لا يوجد طلاب بهذه الحالة ضمن الفلاتر الحالية.');
 const summary='<div class="grid rank-summary">'+kpi('الطلاب المعروضون',participation.total,'من '+cohort.length+' طالبًا في النطاق')+kpi('سلّموا',participation.submitted.length,'دخلوا المنافسة في النطاق','good')+kpi('بدأوا ولم يسلموا',participation.draft.length,'خارج المنافسة مؤقتًا','gold')+kpi('لا تقدم محفوظ',participation.none.length,'بحسب السجلات الحالية')+'</div>';
 const value=s=>rankMetric==='mastery'?s.masteredScore+' / '+max:rankMetric==='completion'?s.submissions+' / '+f.ws.length:rankMetric==='gain'?gain(ratio(s.gainPoints,s.attemptedPoints)):s.firstScore+' / '+max;
 return panel('سباق مراجعة الفصل الثاني',controls+summary+'<div class="grid rank-podium">'+top.map(s=>kpi('المركز '+rankLabel(s.rank),s.name||s.id,value(s),'gold')).join('')+'</div>'+
 '<h3 class="rank-section-title">أصحاب المراكز في النطاق — '+rows.length+'</h3>'+(rows.length?table(['المركز في النطاق','الطالب','المجموعة','الحل المستقل','ورش سلّمها','الإتقان التراكمي','التحسن (نقطة مئوية)','المركز العام الرسمي','مركز المجموعة الرسمي'],rows.map(s=>tr([E(rankLabel(s.rank)),btn('student',s.id,s.name||s.id),E(s.group),E(s.firstScore+' / '+max+' ('+pct(ratio(s.firstScore,max))+')'),s.submissions+' / '+f.ws.length,E(s.masteredScore+' / '+max+' ('+pct(ratio(s.masteredScore,max))+')'),E(gain(ratio(s.gainPoints,s.attemptedPoints))),E(rankLabel(ranks.global.get(s.id)?.rank)),E(rankLabel(ranks.groups.get(s.id)))]))):empty('لا توجد تسليمات مؤهلة للترتيب في هذا النطاق.'))+
 '<p class="note">عدد أصحاب المراكز في النطاق: '+ranked.length+' من '+cohort.length+'. البحث وحالة المشاركة يخفيان الصفوف فقط ولا يغيران المراكز. لتحديد ترتيب مجموعة أو ورشة اخترها من الفلاتر أعلى الصفحة.</p>',
 'المركز الرسمي يعتمد على مجموع درجات المحاولات الأولى من درجات الورش المنشورة. التعادل يمنح نفس المركز (1، 1، 3). الطالب بلا تسليم لا مركز له في النطاق. الإتقان والإنجاز والتحسن مؤشرات مستقلة وليست تغييرًا للمركز الرسمي.')+panel('بدأوا ولم يسلموا — '+participation.draft.length,unrankedTable(participation.draft,true),'خارج المنافسة مؤقتًا في النطاق المحدد. ترتيب العرض حسب آخر تحديث محفوظ، وليس مركزًا تنافسيًا.')+panel('لا تقدم محفوظ — '+participation.none.length,unrankedTable(participation.none,false),'لا توجد سجلات تقدم في النطاق المحدد. قد يكون للطالب مركز رسمي من ورش أخرى؛ غياب السجل لا يثبت أنه لم يفتح الورشة. ترتيب الأسماء أبجدي.');
}
function students(f){
 const order={none:0,draft:1,submitted:2}, rows=[...f.profiles].sort((a,b)=>sort==='name'?String(a.name).localeCompare(String(b.name),'ar'):sort==='rank'?(ranks.global.get(a.id)?.rank??Infinity)-(ranks.global.get(b.id)?.rank??Infinity)||String(a.name).localeCompare(String(b.name),'ar'):sort==='first'?(b.first??-1)-(a.first??-1):sort==='last'?String(b.last||'').localeCompare(String(a.last||'')):order[status(a)]-order[status(b)]||(a.first??-1)-(b.first??-1)||String(a.name).localeCompare(String(b.name),'ar'));
 return panel('دليل الطلاب — '+rows.length,'<div class="section-head"><span class="sub">اضغط على الاسم لتفاصيل الطالب.</span><div><label for="sort">الترتيب: </label><select id="sort"><option value="priority" '+(sort==='priority'?'selected':'')+'>أولوية المتابعة</option><option value="rank" '+(sort==='rank'?'selected':'')+'>المركز العام الرسمي</option><option value="name" '+(sort==='name'?'selected':'')+'>الاسم</option><option value="first" '+(sort==='first'?'selected':'')+'>أعلى محاولة أولى</option><option value="last" '+(sort==='last'?'selected':'')+'>آخر نشاط</option></select></div></div>'+table(['المركز العام','مركز المجموعة','الطالب','الكود','المجموعة','الحالة','ورش بدأها','ورش سلّمها','أول محاولة','الإتقان','إتقان كامل','آخر تحديث'],rows.map(s=>tr([E(rankLabel(ranks.global.get(s.id)?.rank)),E(rankLabel(ranks.groups.get(s.id))),btn('student',s.id,s.name||s.id),E(s.id),E(s.group),rowStatus(s),s.rows.length,s.submissions+' / '+f.ws.length,pct(s.first),pct(s.mastered),s.full,E(date(s.last))]))));
}
function matrix(f){
 const rows=matrixParticipationOrder(f.profiles);
 return panel('خريطة المشاركة',legend+table(['الطالب','المركز العام الرسمي','ورش سلّمها','متوسط أول محاولة',...f.ws.map(title)],rows.map(s=>tr([btn('student',s.id,s.name||s.id),E(rankLabel(ranks.global.get(s.id)?.rank)),s.submissions+' / '+f.ws.length,pct(s.first),...f.ws.map(w=>{const a=s.rows.find(x=>x.slug===w.slug);return btn('student',s.id,!a?'—':a.submitted?pct(ratio(a.first,a.points)):a.answered+' / '+a.points,'matrix '+(!a?'none':a.submitted?'submitted':'draft'))})])),'matrix'),'الترتيب حسب عدد الورش المسلّمة ثم متوسط المحاولة الأولى الموزون بدرجات الورش المسلّمة، ثم التقدم المحفوظ. المركز العام الرسمي مستقل عن ترتيب العرض والفلاتر. الأخضر = درجة المحاولة الأولى، البرتقالي = عدد المطالب المجاب عنها قبل التسليم، الرمادي = لا سجل.');
}
function questions(f){
 const qs=questionMetrics(f.attempts), ideas=ideaMetrics(qs);
 const mapped=ideas.reduce((n,x)=>n+x.items,0);
 const ideaPanel=panel('تحليل الأفكار الموثقة',ideas.length?table(['الورشة','الفكرة','المطالب المرصودة','إجابات الطلاب','الخطأ الأولي','الأخطاء الباقية'],ideas.map(x=>tr([E(wname(x.slug)),E(x.name),x.items,x.n,pct(x.error),pct(x.remaining)]))):empty('لا توجد أفكار موثقة ذات تسليمات في النطاق.'),'تغطية الربط في المطالب المرصودة: '+mapped+' / '+qs.length+'. الربط يغطي الورش الإحدى عشرة الحالية وفق بيانات العرض ومعرفات المطالب؛ أي مطالب جديدة غير مطابقة تظهر على مستوى السؤال دون تخمين. عدد الإجابات ليس عدد الطلاب.');
 return ideaPanel+panel('تشخيص الأخطاء حسب السؤال',qs.length?table(['الورشة','معرف المطلب','العينة','أولًا صحيح','صُحح لاحقًا','خطأ باقٍ','بلا إجابة باقية','الخطأ الأولي','الأخطاء الباقية'],qs.map(q=>tr([E(wname(q.slug)),E(q.id),q.n,q.correct,q.repaired,q.wrong,q.blank,'<span class="pill '+(q.n>=5&&q.error>=40?'bad':'')+'">'+pct(q.error)+'</span>',pct(q.remaining)]))):empty('لا توجد تسليمات في النطاق المحدد.'),'الترتيب حسب نسبة الخطأ الأولي. العينة هي عدد التسليمات. التحليل وفق مفتاح الإجابة الحالي وليس إعادة تصحيح تاريخية؛ لا تُعرض حروف المفاتيح. التنبيه عند 5 تسليمات على الأقل.');
}
function studentDetail(f){
 const s=f.profiles.find(x=>x.id===selected);if(!s){selected=null;return students(f)}
 const allGroup=data.students.filter(x=>x.group===s.group), ids=new Set(allGroup.map(x=>x.id)), ws=new Set(f.ws.map(w=>w.slug));
 const g=metrics(allGroup,data.attempts.filter(a=>ids.has(a.student)&&ws.has(a.slug)),f.ws);
 return panel(s.name||s.id,btn('tab','students','العودة إلى دليل الطلاب')+'<p>'+E(s.id)+' · '+E(s.group)+' · '+rowStatus(s)+'</p><div class="grid">'+kpi('المركز العام الرسمي',rankLabel(ranks.global.get(s.id)?.rank),ranks.global.has(s.id)?ranks.global.get(s.id).firstScore+' / '+sum(data.workshops,'points'):'لا تسليم','gold')+kpi('مركز المجموعة الرسمي',rankLabel(ranks.groups.get(s.id)),s.group,'gold')+kpi('سلّم',s.submissions+' / '+f.ws.length)+kpi('أول محاولة',pct(s.first),'متوسط المجموعة '+pct(g.first))+kpi('الإتقان',pct(s.mastered),'متوسط المجموعة '+pct(g.mastered),'good')+kpi('آخر تحديث',date(s.last))+'</div>'+table(['الورشة','الحالة','الإجابات','أول محاولة','الإتقان','خريطة المطالب','آخر تحديث'],f.ws.map(w=>{const a=s.rows.find(x=>x.slug===w.slug);return tr([E(title(w)),!a?'—':a.submitted?'سلّم':'مسودة',a?a.answered+' / '+a.points:'—',a?.submitted?a.first+' / '+a.points:'—',a?.submitted?a.mastered+' / '+a.points:'—',a?.submitted?'<div class="heat">'+[...(a.questions||[])].sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true})).map(q=>'<span class="'+E(q.status)+'" title="'+E(q.id+' · '+(statusLabels[q.status]||'غير معروف'))+'">'+E(q.id.replace(/^rev06-q/,'').replace(/^wire-/,''))+'</span>').join('')+'</div>':'—',E(date(a?.updated_at))])}))+'<div class="legend"><span>الأخضر: صحيح من البداية</span><span>الأزرق: صُحح لاحقًا</span><span>الأحمر: خطأ باقٍ</span><span>الرمادي: بلا إجابة</span></div>');
}
function render(){
 if(!data)return;let f=filter();for(const b of $('tabs').querySelectorAll('button'))b.setAttribute('aria-selected',String(b.dataset.tab===tab||(tab==='detail'&&b.dataset.tab==='students')));
 $('view').innerHTML=f.students.length?({overview,workshops,groups,rankings,students,matrix,questions,detail:studentDetail}[tab]||overview)(f):empty('لا يوجد طلاب يطابقون الفلاتر.');
}
function clearData(message){generation++;data=null;ranks=null;owner=null;selected=null;$('view').replaceChildren();$('app').hidden=true;$('stamp').textContent='';$('refresh').disabled=true;$('print').disabled=true;$('access').textContent=message;clearInterval(timer)}
async function refresh(){
 if(busy)return;busy=true;const g=++generation;$('refresh').disabled=true;$('access').textContent='جاري تحديث البيانات…';
 try{const ctx=await loadAdminAccess(sb);if(g!==generation)return;if(!ctx.isOwner)throw Error('owner_required');owner=ctx.user.id;
 const {data:d,error}=await sb.rpc('admin_ch2_review_observatory');if(g!==generation)return;if(error||!d||!Array.isArray(d.students)||!Array.isArray(d.workshops)||!Array.isArray(d.attempts))throw Error('read_failed');
 data=d;ranks=rankIndex(d.students,d.attempts,d.workshops);opts($('group'),[...new Set(d.students.map(s=>s.group))].sort().map(g=>[g,g]),'كل المجموعات');opts($('workshop'),d.workshops.map(w=>[w.slug,title(w)]),'كل الورش');
 $('app').hidden=false;$('failure').hidden=true;$('access').textContent='● بيانات مباشرة · للمالك فقط · قراءة فقط';$('stamp').textContent='آخر تحديث: '+date(d.as_of)+' (القاهرة)';$('print').disabled=false;render();
 }catch(e){if(g!==generation)return;clearData('لا توجد بيانات معروضة');$('failure').hidden=false;$('failure').textContent='تعذر فتح المرصد. يلزم تسجيل الدخول بحساب المالك وتفعيل خدمة المرصد. ارجع إلى لوحة الإدارة ثم حاول مجددًا.'}
 finally{busy=false;if(data||g===generation-1&&$('failure').hidden===false)$('refresh').disabled=false;}
}
$('refresh').onclick=refresh;$('print').onclick=()=>window.print();
$('tabs').onclick=e=>{const b=e.target.closest('button[data-tab]');if(b){tab=b.dataset.tab;selected=null;render()}};
for(const id of ['group','workshop','state'])$(id).onchange=()=>{selected=null;if(tab==='detail')tab='students';render()};
$('search').oninput=()=>{selected=null;if(tab==='detail')tab='students';render()};
$('reset').onclick=()=>{$('group').value='all';$('workshop').value='all';$('state').value='all';$('search').value='';selected=null;tab='overview';render()};
$('view').onchange=e=>{if(e.target.id==='sort'){sort=e.target.value;render()}else if(e.target.id==='rankMetric'){rankMetric=e.target.value;render()}};
$('view').onclick=e=>{const b=e.target.closest('button[data-action]');if(!b)return;const v=b.dataset.value;switch(b.dataset.action){case 'student':selected=v;tab='detail';break;case 'tab':tab=v;selected=null;break;case 'state':$('state').value=v;tab='students';break;case 'workshop':$('workshop').value=v;tab='overview';break;case 'group':$('group').value=v;tab='overview';break}render()};
sb.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(owner&&session?.user?.id!==owner)){clearData('انتهت الجلسة');$('failure').hidden=false;$('failure').textContent='ارجع إلى لوحة الإدارة لتسجيل الدخول.'}});
await refresh();if(data)timer=setInterval(()=>{if(!document.hidden)refresh()},120000);
