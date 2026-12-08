import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metrics,studentMetrics,questionMetrics,ideaFor,ideaMetrics,matches,esc,rankStudents,rankIndex,rankingParticipation,matrixParticipationOrder} from '../../ch2-review-observatory-model.mjs';
const w=[{slug:'flux-v1',published_at:'2026-12-01T00:00:00Z'},{slug:'wire',published_at:'2026-12-06T00:00:00Z'}];
const s=[{id:'1',name:'Test A',group:'X'},{id:'2',name:'Test B',group:'X'},{id:'3',name:'Test C',group:'Y'}];
const a=[{student:'1',slug:'flux-v1',submitted:true,first:8,mastered:10,points:10,questions:[{id:'K004-1',status:'repaired',initial_blank:false},{id:'B003-1',status:'correct',initial_blank:false}]},{student:'1',slug:'wire',submitted:true,first:0,mastered:0,points:20,questions:[{id:'1',status:'blank',initial_blank:true}]},{student:'2',slug:'flux-v1',submitted:false,first:0,mastered:0,points:10,questions:[]}];
test('weighted performance and distinct student participation',()=>{const m=metrics(s,a,w);assert.equal(m.eligible,3);assert.equal(m.started,2);assert.equal(m.done,1);assert.equal(m.draft,1);assert.equal(m.none,1);assert.equal(m.submissions,2);assert.equal(m.first,8/30*100);assert.equal(m.mastered,10/30*100);assert.equal(m.completion,2/6*100)});
test('zero is not missing, drafts excluded',()=>{assert.equal(studentMetrics(s[0],[a[1]],w).first,0);assert.equal(studentMetrics(s[2],a,w).first,null);assert.equal(matches(studentMetrics(s[1],a,w),'draft'),true);assert.equal(matches(studentMetrics(s[2],a,w),'low'),false)});
test('question statuses and documented idea aggregation',()=>{const q=questionMetrics(a),i=ideaMetrics(q);assert.equal(q.length,3);assert.equal(i.length,1);assert.equal(i[0].items,2);assert.equal(i[0].n,2);assert.equal(i[0].error,50);assert.equal(i[0].remaining,0);assert.equal(ideaFor('flux-v1','B009-3'),'التغير في الفيض');assert.equal(ideaFor('wire','Q009-3'),null);assert.equal(ideaFor('flux-v1','Q999-1'),null)});
test('empty cohort and safe escaping',()=>{assert.equal(metrics([],[],w).completion,null);assert.equal(metrics(s,[],w).first,null);assert.equal(esc('<img src=x>'),'&lt;img src=x&gt;')});
test('read-only owner authorization contract',()=>{const sql=readFileSync(new URL('../../supabase/migrations/20261207000000_ch2_review_observatory.sql',import.meta.url),'utf8');assert.match(sql,/auth\.uid\(\) is null/);assert.match(sql,/a\.is_active and a\.is_owner/);assert.match(sql,/app_metadata/);assert.match(sql,/revoke all on function public\.admin_ch2_review_observatory\(\) from public,anon,authenticated/);assert.match(sql,/grant execute on function public\.admin_ch2_review_observatory\(\) to authenticated/);assert.doesNotMatch(sql,/\b(?:insert into|update public\.|delete from|truncate)\b/i);assert.doesNotMatch(sql,/'(?:answer|keys|choices|corrected)'\s*,/);});

const liveIds={"flux-v1":["B003-1","K004-1","B099-1","B008-1","B004-1","K055-1","B011-1","K067-1","K062-1","B002-1","K002-1","B014-1","B014-2","B007-1","K034-1","B009-1","B009-2","B009-3","K029-1","B006-1","K066-1","B015-1","K006-1","K008-1","B010-1","B012-1"],"ch2-review-wire":["wire-01-1","wire-02-1","wire-03-1","wire-04-1","wire-05-1","wire-06-1","wire-07-1","wire-08-1","wire-09-1","wire-10-1","wire-11-1","wire-12-1","wire-13-1","wire-14-1","wire-15-1","wire-16-1","wire-17-1","wire-18-1","wire-19-1","wire-20-1","wire-21-1","wire-22-1","wire-23-1","wire-24-1","wire-25-1","wire-26-1","wire-27-1","wire-28-1","wire-29-1","wire-30-1","wire-30-2","wire-31-1","wire-32-1","wire-33-1","wire-34-1","wire-35-1"],"ch2-review-circular":["1.1","2.1","3.1","4.1","5.1","6.1","7.1","8.1","9.1","10.1","11.1","12.1","13.1","14.1","15.1","16.1","17.1","18.1","19.1","19.2","19.3","20.1","21.1","22.1","23.1","24.1","25.1","26.1","27.1","28.1","29.1","30.1"],"ch2-review-solenoid":["1.1","2.1","3.1","4.1","5.1","6.1","7.1","8.1","9.1","10.1","11.1"],"ch2-review-torque":["1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","16","17","18","19","20","21","22"],"ch2-review-galvanometer":["1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","16","17","18"],"ch2-review-ammeter":["1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","16","17","18","19","20","21","22"],"ch2-review-voltmeter":["1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","16","17","18","19","20","21","22"],"ch2-review-magnetic-force":["1-1","2-1","3-1","4-1","5-1","6-1","7-1","8-1","9-1","10-1","11-1","12-1","13-1","14-1","15-1","16-1","17-1","18-1","19-1","19-2","19-3","20-1","21-1","22-1","23-1","24-1","25-1","25-2","26-1","27-1","28-1","29-1","30-1"],"ch2-review-mutual-force":["rev06-q01","rev06-q02","rev06-q03","rev06-q04","rev06-q05","rev06-q06","rev06-q07","rev06-q08","rev06-q09","rev06-q10","rev06-q11","rev06-q12","rev06-q13","rev06-q14","rev06-q15","rev06-q16","rev06-q17","rev06-q18","rev06-q19","rev06-q20","rev06-q21","rev06-q22","rev06-q23","rev06-q24","rev06-q25","rev06-q26","rev06-q27","rev06-q28","rev06-q29","rev06-q30","rev06-q31","rev06-q32","rev06-q33","rev06-q34","rev06-q35","rev06-q36","rev06-q37","rev06-q38"],"ch2-review-ohmmeter":["10","11","12","13","14","15","16","17","18","19","20","21","22","01","02","03","04","05","06","07","08","09"]};
const supported={"flux-v1":8,"ch2-review-wire":11,"ch2-review-circular":9,"ch2-review-solenoid":5,"ch2-review-torque":8,"ch2-review-galvanometer":7,"ch2-review-ammeter":8,"ch2-review-voltmeter":8,"ch2-review-magnetic-force":8,"ch2-review-mutual-force":10,"ch2-review-ohmmeter":7};

test('coverage of 282 mapped live parts and 89 ideas',()=>{let count=0,ideas=0;for(const [slug,ids] of Object.entries(liveIds)){const names=ids.map(id=>ideaFor(slug,id));if(Object.hasOwn(supported,slug)){assert.ok(names.every(Boolean));assert.equal(new Set(names).size,supported[slug]);count+=ids.length;ideas+=supported[slug]}else assert.ok(names.every(x=>x===null));}assert.equal(count,282);assert.equal(ideas,89)});
test('exact boundaries and unmapped slugs',()=>{assert.equal(ideaFor('flux-v1','B004-1'),'الزوايا والمقارنة');assert.equal(ideaFor('flux-v1','K004-1'),'الفيض وكثافة الفيض');assert.equal(ideaFor('ch2-review-wire','wire-30-2'),'تحريك السلك ودورانه');assert.equal(ideaFor('ch2-review-circular','19.3'),'محصلة مجالين بعد الدوران');assert.equal(ideaFor('ch2-review-solenoid','10.1'),'محصلة اللولبي والسلك المستقيم');for(const [slug,id] of [['flux-v1','Q003-1'],['flux-v1','B003-2'],['ch2-review-wire','wire-30-3'],['ch2-review-circular','19.4'],['ch2-review-magnetic-force','19-4'],['ch2-review-mutual-force','rev06-q39'],['ch2-review-ohmmeter','1'],['__proto__','x'],['ch2-review-wire','__proto__']])assert.equal(ideaFor(slug,id),null)});
test('multi-workshop diagnostic grouping does not pool different workshops',()=>{const rows=[{slug:'flux-v1',id:'B003-1',n:2,correct:1,repaired:1,wrong:0,blank:0},{slug:'ch2-review-solenoid',id:'1.1',n:2,correct:0,repaired:1,wrong:1,blank:0},{slug:'ch2-review-magnetic-force',id:'1-1',n:2,correct:0,repaired:0,wrong:2,blank:0}];const ideas=ideaMetrics(rows);assert.equal(ideas.length,3);assert.equal(ideas.reduce((sum,x)=>sum+x.n,0),6);assert.equal(ideas.find(x=>x.slug==='ch2-review-magnetic-force').remaining,100);assert.equal(ideas.find(x=>x.slug==='ch2-review-solenoid').remaining,50)});

test('published force boundaries and zero-padded ohmmeter identifiers',()=>{assert.equal(ideaFor('ch2-review-magnetic-force','19-3'),'القوة على الأسلاك المنكسرة والمنحنية');assert.equal(ideaFor('ch2-review-magnetic-force','25-2'),'الوزن والاتزان والحركة');assert.equal(ideaFor('ch2-review-mutual-force','rev06-q23'),'محصلة القوى بين ثلاثة أسلاك أو أكثر');assert.equal(ideaFor('ch2-review-mutual-force','rev06-q24'),'انعدام القوة والربط بمحصلة كثافة الفيض');assert.equal(ideaFor('ch2-review-ohmmeter','06'),'بناء الأوميتر وضبطه');assert.equal(ideaFor('ch2-review-ohmmeter','07'),'من التيار إلى المقاومة');assert.equal(ideaFor('ch2-review-ohmmeter','22'),'منحنيات الأوميتر والميل');assert.equal(ideaFor('ch2-review-ohmmeter','6'),null)});


const rankWs=[{slug:'a',points:10},{slug:'b',points:20}];
const rankRoster=[{id:'1',name:'A',group:'X'},{id:'2',name:'B',group:'X'},{id:'3',name:'C',group:'Y'},{id:'4',name:'D',group:'X'},{id:'5',name:'E',group:'Y'},{id:'6',name:'F',group:'Y'}];
const attempt=(student,slug,first,mastered,points,submitted=true)=>({student,slug,first,mastered,points,submitted});
const rankAttempts=[attempt('1','a',8,10,10),attempt('1','b',15,20,20),attempt('2','a',10,10,10),attempt('3','b',20,20,20),attempt('3','a',3,9,10),attempt('4','a',9,10,10,false),attempt('5','a',0,5,10),attempt('6','a',8,10,10)];
test('cumulative first-score ranking, competition ties, drafts and submitted zero',()=>{
 const r=rankStudents(rankRoster,rankAttempts,rankWs);
 assert.deepEqual(r.map(s=>[s.id,s.rank,s.firstScore]),[['1',1,23],['3',1,23],['2',3,10],['6',4,8],['5',5,0]]);
 assert.ok(r.every(s=>s.maxPoints===30));
 assert.equal(r.find(s=>s.id==='2').firstScore,10);
 assert.equal(rankStudents(rankRoster,rankAttempts.map(a=>({...a,mastered:a.points})),rankWs).map(s=>s.id).join(),r.map(s=>s.id).join());
});
test('official global and group ranks and workshop scope',()=>{
 const r=rankIndex(rankRoster,rankAttempts,rankWs);
 assert.equal(r.global.get('3').rank,1);assert.equal(r.groups.get('3'),1);assert.equal(r.groups.get('2'),2);assert.equal(r.groups.get('6'),2);assert.equal(r.global.has('4'),false);
 const a=rankStudents(rankRoster,rankAttempts,[rankWs[0]]);
 assert.equal(a[0].id,'2');assert.equal(a[0].maxPoints,10);
 assert.equal(a.find(s=>s.id==='6').rank,2);
 // Filtering visible rows must not recompute their places.
 assert.equal(rankStudents(rankRoster,rankAttempts,rankWs).filter(s=>s.id==='2')[0].rank,3);
});
test('independent mastery, completion and improvement rankings',()=>{
 assert.deepEqual(rankStudents(rankRoster,rankAttempts,rankWs,'mastery').slice(0,2).map(s=>s.id),['1','3']);
 assert.deepEqual(rankStudents(rankRoster,rankAttempts,rankWs,'completion').slice(0,2).map(s=>s.rank),[1,1]);
 assert.equal(rankStudents(rankRoster,rankAttempts,rankWs,'gain')[0].id,'5');
 assert.equal(rankStudents(rankRoster,[],rankWs).length,0);
});
test('ranking interface wiring and stable filters',()=>{
 const html=readFileSync(new URL('../../admin-ch2-review-observatory.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../../ch2-review-observatory.js',import.meta.url),'utf8');
 assert.match(html,/data-tab="rankings"/);assert.match(js,/rankStudents\(cohort,data.attempts,f.ws,rankMetric\)/);
 assert.match(js,/rankIndex\(d.students,d.attempts,d.workshops\)/);assert.match(js,/ranked.filter\(s=>visible.has\(s.id\)\)/);
});


test('all 59 synthetic students partitioned exactly once, no fictitious places',()=>{
 const roster=Array.from({length:59},(_,i)=>({id:String(i),name:'Synthetic '+i,group:i%2?'X':'Y'}));
 const attempts=roster.slice(0,26).map((s,i)=>({...attempt(s.id,'a',i<16?i%10:0,i<16?10:0,10,i<16),answered:5,updated_at:'2026-12-07T12:00:00Z'}));
 const profiles=roster.map(s=>studentMetrics(s,attempts,rankWs));
 const p=rankingParticipation(profiles), ranks=rankStudents(roster,attempts,rankWs);
 assert.deepEqual([p.total,p.submitted.length,p.draft.length,p.none.length],[59,16,10,33]);
 assert.equal(ranks.length,16);
 assert.equal(new Set([...p.submitted,...p.draft,...p.none].map(s=>s.id)).size,59);
 assert.ok([...p.draft,...p.none].every(s=>!ranks.some(r=>r.id===s.id)));
 assert.ok(ranks.some(r=>r.firstScore===0));
 for(const metric of ['first','mastery','completion','gain'])assert.equal(rankStudents(roster,attempts,rankWs,metric).length,16);
});
test('participation follows visible profiles and chosen workshop without changing global places',()=>{
 const roster=[...rankRoster,{id:'7',name:'G',group:'Y'}];
 const profiles=roster.map(s=>studentMetrics(s,rankAttempts.filter(a=>a.slug==='b'),[rankWs[1]]));
 const p=rankingParticipation(profiles);
 assert.deepEqual(p.submitted.map(s=>s.id),['1','3']);
 assert.ok(p.none.some(s=>s.id==='2'));
 assert.equal(rankIndex(roster,rankAttempts,rankWs).global.get('2').rank,3);
 const visible=profiles.filter(s=>s.group==='X'&&matches(s,'none'));
 const limited=rankingParticipation(visible);
 assert.equal(limited.total,2);assert.equal(limited.none.length,2);assert.equal(limited.submitted.length,0);
 const draftOnly=rankingParticipation(roster.map(s=>studentMetrics(s,rankAttempts,rankWs)).filter(s=>matches(s,'draft')));
 assert.deepEqual(draftOnly.draft.map(s=>s.id),['4']);assert.equal(draftOnly.total,1);
});
test('rank tab renders both unranked participation sections and visible totals',()=>{
 const js=readFileSync(new URL('../../ch2-review-observatory.js',import.meta.url),'utf8');
 assert.match(js,/rankingParticipation\(f.profiles\)/);
 assert.match(js,/unrankedTable\(participation.draft,true\)/);
 assert.match(js,/unrankedTable\(participation.none,false\)/);
 assert.match(js,/kpi\('الطلاب المعروضون',participation.total/);
});

test('matrix sorts by submitted count, weighted performance, then saved draft progress without mutation',()=>{
 const ws=[{slug:'a',points:10},{slug:'b',points:30},{slug:'c',points:20}];
 const roster=['none','draft-small','draft-large','zero','perfect-one','lower-two','higher-two','draft-wide','tie-two'].map(id=>({id,name:id,group:'X'}));
 const row=(student,slug,first,submitted=true,answered=0)=>({student,slug,first,mastered:first,points:ws.find(w=>w.slug===slug).points,submitted,answered});
 const attempts=[row('draft-small','a',0,false,1),row('draft-large','a',0,false,9),row('draft-wide','a',0,false,1),row('draft-wide','b',0,false,1),row('zero','a',0),row('perfect-one','a',10),row('lower-two','a',10),row('lower-two','b',12),row('higher-two','a',5),row('higher-two','b',27),row('tie-two','a',8),row('tie-two','b',24),row('tie-two','c',0,false,2)];
 const profiles=roster.map(s=>studentMetrics(s,attempts,ws));
 const before=profiles.map(s=>s.id);
 const ranksBefore=[...rankIndex(roster,attempts,ws).global];
 const ordered=matrixParticipationOrder(profiles);
 assert.deepEqual(ordered.map(s=>s.id),['tie-two','higher-two','lower-two','perfect-one','zero','draft-wide','draft-large','draft-small','none']);
 assert.equal(ordered[0].first,80);
 assert.equal(ordered.find(s=>s.id==='zero').first,0);
 assert.equal(ordered.at(-1).first,null);
 assert.deepEqual(profiles.map(s=>s.id),before);
 assert.deepEqual([...rankIndex(roster,attempts,ws).global],ranksBefore);
 assert.deepEqual(matrixParticipationOrder(profiles.filter(s=>s.id==='zero'||s.id==='none')).map(s=>s.id),['zero','none']);
 assert.deepEqual(matrixParticipationOrder([]),[]);
});
test('matrix shows official global rank, submitted count and performance using sorted filtered profiles',()=>{
 const js=readFileSync(new URL('../../ch2-review-observatory.js',import.meta.url),'utf8');
 const matrix=js.slice(js.indexOf('function matrix(f)'),js.indexOf('function questions(f)'));
 assert.match(matrix,/matrixParticipationOrder\(f\.profiles\)/);
 assert.match(matrix,/ranks\.global\.get\(s\.id\)\?\.rank/);
 assert.match(matrix,/s\.submissions/);
 assert.match(matrix,/pct\(s\.first\)/);
});
