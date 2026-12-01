import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('student-insights-core.js','utf8');
const core=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('missing data is never converted to zero',()=>{
 assert.equal(core.percent(null),'—');assert.equal(core.percent(0),'0%');assert.equal(core.resultOf({status:'not_recorded',score:0,max_score:10}),null);
 assert.equal(core.resultOf({status:'absent',score:null,max_score:10}),0);
 assert.equal(core.quizSummary([{status:'scored',score:8,max_score:10},{status:'absent',max_score:10},{status:'not_recorded',max_score:10}]).personal,40);
});
test('weights follow cycle configuration and do not manufacture official readiness',()=>{
 const m={quiz_ratio:80,platform_score:75,attendance_rate:90,homework_rate:85,online_homework_rate:100,readiness_score:82.4};
 const old={weights:{quizzes:40,platform:30,attendance:10,homework:20}};
 const modern={weights:{assessment_model:'chapter2_sources',quizzes:40,platform:30,attendance:10,homework:10,online_homework:10}};
 assert.equal(core.sources(old,m).length,4);assert.equal(core.sources(modern,m).length,5);
 assert.equal(core.sources(modern,m).find(x=>x.key==='online_homework').points,10);
 assert.equal(core.sources({...modern,weights:{...modern.weights,assessment_model:'unknown'}},m).every(x=>x.points===null),true);
 assert.equal(core.sources(modern,{...m,quiz_ratio:null})[0].points,null);
});
test('isolated insights endpoint derives identity from JWT and only reads data',()=>{
 const server=readFileSync('supabase/functions/student-insights/index.ts','utf8');
 assert.match(server,/auth\.auth\.getUser/);assert.match(server,/isolation level repeatable read read only/);
 assert.match(server,/private\.assessment_cycle_metrics/);assert.match(server,/public\.assessment_cycle_snapshots/);
 assert.match(server,/c\.id=\$1::uuid and c\.grade_level=\$2/);
 assert.doesNotMatch(server,/body\??\.user_id|body\??\.student_id|insert\s+into|delete\s+from|update\s+(public|private)\.|truncate\s+/i);
 assert.match(server,/cycle_not_available/);assert.match(server,/Cache-Control":"private, no-store"/);
});