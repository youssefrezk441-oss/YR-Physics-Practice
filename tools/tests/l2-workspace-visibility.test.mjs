import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, extname, sep } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';

// Exercise the actual publish-time compiled student dashboard and the REAL
// student-workspace-navigation-v1.js. Supabase is stubbed ONLY for this local browser.
// No production user credentials, databases, network mutations, or live accounts.
const root=resolve(process.cwd());
const nav=readFileSync(join(root,'student-workspace-navigation-v1.js'),'utf8');
const loader=readFileSync(join(root,'student.html'),'utf8');
const base=readFileSync(join(root,'student-base.html'),'utf8');
const groups={
 workshops:[
  ['openUnifiedL1Workshop','/workshop.html?workshop=third-secondary-term-2-lecture-1'],
  ['openCh2Lecture5Workshop','/workshop.html?workshop=third-secondary-term-2-lecture-5'],
  ['openLesson1Review35','/workshop.html?workshop=third-secondary-term-2-lesson-1-review-35'],
  ['openCh2TorqueGalvanometerReview','/workshop.html?workshop=third-secondary-term-2-torque-galvanometer-review&track=home']
 ],
 homework:[
  ['openLecture1Homework','/lecture1-homework.html'],
  ['openBookRemainder','/lesson1-book-remaining.html'],
  ['openLesson2BookHomework','/lesson2-book-homework.html'],
  ['openLecture5BookHomework','/lecture5-book-homework.html'],
  ['openLesson3BookHomework','/lecture1-homework.html?workshop=third-secondary-term-2-lesson-3-book-homework'],
  ['openLesson4GalvanometerHomework','/lecture1-homework.html?workshop=third-secondary-term-2-lesson-4-galvanometer-homework'],
  ['openLesson4AmmeterHomework','/lecture1-homework.html?workshop=third-secondary-term-2-lesson-4-ammeter-homework'],
  ['openLesson4VoltmeterHomework','/lecture1-homework.html?workshop=third-secondary-term-2-lesson-4-voltmeter-homework'],
  ['openLesson4OhmmeterHomework','/lecture1-homework.html?workshop=third-secondary-term-2-lesson-4-ohmmeter-homework']
 ]
};
test('Chapter 2 activities use the existing eligible launchers',()=>{
 const sources=nav.slice(nav.indexOf('const availableSources=['),nav.indexOf('];',nav.indexOf('const availableSources=['))+2);
 for(const [id] of Object.values(groups).flat()){
  if(id.startsWith('openLesson4'))assert.ok(loader.includes(JSON.stringify(id)),`missing launcher ${id}`);
  else assert.ok(loader.replaceAll('\\"','"').includes(`id="${id}"`),`missing launcher ${id}`);
  assert.ok(sources.includes('"'+id+'"'),`the workspace does not watch ${id}`);
 }
 assert.match(base,/student-workspace-navigation-v1\.js\?v=\d{8}-[a-z0-9-]+/);
});

const fakeSupabase=String.raw`export function createClient(){
 const grade=new URL(globalThis.location.href).searchParams.has('legacy_grade')?'3 ثانوي':'الصف الثالث الثانوي';
 const profile={full_name:'طالب تجربة',student_code:'SYN-L2-001',grade_level:grade,group_code:'N3-A',center_name:'ناهيا'};
 return {
  auth:{
   getSession:async()=>({data:{session:{access_token:'synthetic-test-token',user:{id:'synthetic-only',app_metadata:{role:'student'}}}}}),
   signOut:async()=>({error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})
  },
  rpc:async(name,args)=>{
   if(name==='claim_student_insights_notice'){
    const key='synthetic-notice-count';const count=Number(sessionStorage.getItem(key)||0);
    if(count>=2)return {data:false};sessionStorage.setItem(key,String(count+1));return {data:true};
   }
   return {data:null,error:{message:'not enabled in synthetic fixture'}};
  },
  functions:{invoke:async(name,{body}={})=>{
   if(name==='student-practice'){
    if(body?.action==='ping')return {data:{profile}};
    if(body?.action==='list_sets')return {data:{sets:[]}};
    if(body?.action==='history')return {data:{attempts:[]}};
   }
   if(name==='student-identity'&&body?.action==='me')return {data:{ok:true,enforcement:false,review:{status:'approved',legacy_account:true},profile:{is_active:true,profile_schema_version:1},required_profile_schema_version:1}};
   if(name==='student-identity'&&body?.action==='config')return {data:{ok:true,registration_enabled:true,profile_enforcement_enabled:false,profile_update_enabled:true}};
   if(name==='paper-homework'&&body?.action==='load'){
    const submission={mcq_score:0,mcq_max_score:1,answered_parts:1,unanswered_parts:0,answers:[
     {question_id:'q',question_title:'سؤال واجب تجريبي',image_path:'',answer_state:'answered',response_kind:'auto_mcq',
      answer_json:{raw:'ب'},is_correct:false,label:'الاختيار',display_answer:'أ'}
    ]};
    return {data:{ok:true,workshop:{title:'واجب تجريبي'},submission}};
   }
   if(name==='paper-homework'&&body?.action==='ping'){
    const pending=body.workshop_slug==='third-secondary-term-2-lecture-5-book-homework'&&new URL(location.href).searchParams.has('pending_homework');
    const pendingL3=body.workshop_slug==='third-secondary-term-2-lesson-3-book-homework'&&new URL(location.href).searchParams.has('pending_l3_homework');
    const pendingOhmmeter=body.workshop_slug==='third-secondary-term-2-lesson-4-ohmmeter-homework'&&new URL(location.href).searchParams.has('pending_l3_homework');
    const available=!pending&&!pendingL3&&!pendingOhmmeter;
    return {data:{ok:available,available,workshop:{slug:body.workshop_slug}}};
   }
   if(name==='student-insights'){
    const ids=['00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001'];
    const cycles=[{id:ids[0],title:'الفصل الثاني',archived:false,status:'open',weights:{quizzes:40,platform:30,attendance:10,homework:10,online_homework:10,assessment_model:'chapter2_sources'}},
     {id:ids[1],title:'الفصل الأول',archived:true,status:'frozen',weights:{quizzes:40,platform:30,attendance:10,homework:20}}];
    if(body.action==='catalog')return {data:{ok:true,cycles}};
    const cycle=cycles.find(c=>c.id===body.cycle_id);if(!cycle)return {data:{error:'cycle_not_available'}};
    if(new URL(location.href).searchParams.has('insights_mismatch'))return {data:{ok:true,cycle:cycles[1],metrics:{readiness_score:99}}};
    const modern=!cycle.archived,metrics={readiness_score:modern?82.4:71.2,attendance_rate:90,homework_rate:85,quiz_ratio:80,platform_score:75,total_sessions:modern?10:8,present:modern?9:8,absent:modern?1:0,homework_known:4,homework_unknown:0,quiz_earned:32,quiz_possible:40,quiz_scored:2,quiz_absent:1,quiz_pending:1,platform_completed:2,platform_available:3,platform_best_score_sum:150,platform_total_possible:200,online_homework_submitted:6,online_homework_available:8,online_homework_counted:6,online_homework_rate:100};
    return {data:{ok:true,cycle,metrics,sessions:[{title:modern?'حصة الفصل الثاني فقط':'حصة الفصل الأول فقط',session_date:'2026-10-29',attendance:'present',has_homework:true,homework_status:'done'}],tests:[{test_name:modern?'كويز الفصل الثاني فقط':'كويز الفصل الأول فقط',status:'scored',score:8,max_score:10,session_date:'2026-10-29'},{test_name:'اختبار قيد التسجيل',status:'not_recorded',score:null,max_score:10},{test_name:'اختبار غياب',status:'absent',score:0,max_score:10}],comprehensive:null}};
   }
   if(name==='student-honor-board'&&body?.action==='home_progress'){
    const mode=new URL(location.href).searchParams.get('home_case');
    const homework={kind:'homework',slug:'third-secondary-term-2-lecture-5-book-homework',title:'واجب القوة المغناطيسية'};
    const workshop={kind:'workshops',slug:'third-secondary-term-2-lecture-1',track:'home',title:'ورشة المحاضرة الأولى — ورشة الواجب'};
    const pending=mode==='urgent'?[{...homework,due_at:new Date(Date.now()+3600000).toISOString()},workshop]
      :mode==='required'?[homework,workshop]
      :mode==='ready'?[{...homework,remaining_choices:0,saved_choices:60}]
      :mode==='reopened'?[workshop,{...homework,reopened:true,remaining_choices:3,saved_choices:57}]
      :[];
    const counts={class:{total:2,pending:0,completed:2},home:{total:2,pending:0,completed:2},book:{total:3,pending:0,completed:3},review:{total:1,pending:0,completed:1}};
    for(const item of pending){const c=counts[item.kind==='homework'?'book':item.track];c.pending++;c.completed--}
    const tasks={total:8,completed:8-pending.length,pending:pending.length,by_category:counts};
    return {data:{ok:true,progress:{ranked:false,attendance:{total:0},classroom_homework:{total:1,pending:0},
      quizzes:{pending:1},homework:{submitted:3,counted:3},workshops:{completed:2,counted:2},pending,tasks}}};
   }
   if(name==='student-ch2-mistakes'&&body?.action==='summary'){
    const all=new URL(location.href).searchParams.get('home_case')==='complete';
    return {data:{ok:true,summary:{total_mistakes:10,corrected:all?10:6,self_reviewed:0,remaining:all?0:4}}};
   }
   if(name==='student-honor-board'&&body?.cycles?.grade3==='CHAPTER2-2026-G3-01'){
    const cycle={id:'synthetic-cycle',code:'CHAPTER2-2026-G3-01',title:'الفصل الثاني',status:'open'};
    const top10=Array.from({length:12},(_,i)=>({rank:i<2?i+1:i===2?2:Math.min(10,i),full_name:'طالب '+i,overall:i===2?99:i===11?90:100-i}));
    return {data:{profile:{grade_key:'grade3'},available_cycles:{grade3:[cycle]},grades:{grade3:{
      cycle,label:'الصف الثالث الثانوي',phase:'readiness',top10,podium:top10.slice(0,4),leaders:{quizzes:[{...top10[1],rank:1},{...top10[2],rank:1}]},
      risers:[{...top10[1],rank:1,improvement:10,latest_test:80,previous_average:70}],
      personal:{eligible:false,quiz_possible:40,quiz_earned:18,completed_sets:1,available_sets:2,
        online_homework_submitted:1,online_homework_counted:3,platform_score:40,homework_score:null,
        progress:{attendance:{present:0,total:0},classroom_homework:{total:1,pending:1},quizzes:{taken:1,pending:1}}}
    }}}};
   }
   if(name==='student-ch2-mistakes'&&body?.action==='ping')return {data:{ok:true,available:true}};
   if(name==='unified-workshop'&&body?.action==='track_status')return {data:{ok:true,tracks:[
     {track_key:'class',mode:'interactive',total_parts:18,attempted_parts:18,saved_parts:0,submitted_at:null},
     {track_key:'home',mode:'final_submit',total_parts:18,attempted_parts:0,saved_parts:12,submitted_at:null}
    ]}};
    if(name==='unified-workshop'&&body?.action==='load'){
    const track={track_key:body.track,title:body.track==='home'?'التدريب المنزلي':'ورشة الحصة',mode:body.track==='home'?'final_submit':'interactive'};
    const workshop={academic_term:'second'};
    const questions=[{id:'q',question_ref:'q',title:'سؤال ورشة تجريبي',question_kind:'concept',skill_ref:'test',skill_name:'التجربة',
     parts:[{id:'p',part_key:'main',label:'الاختيار',input_type:'mcq',options_public:[{value:'أ',label:'الأول'},{value:'ب',label:'الثاني'}]}]}];
    const answer={part_id:'p',answer_json:{raw:'ب',normalized:'ب'},is_correct:false,display_answer:'أ'};
    const read_only=!new URL(location.href).searchParams.has('unfinished');
    return {data:{ok:true,workshop,track,questions,read_only,
      progress:[{part_id:'p',attempts_count:1,last_answer:answer.answer_json}],
      submission:track.track_key==='home'?{answers:[answer]}:null}};
   }
   if(name==='unified-workshop'&&body?.action==='ping')return {data:{ok:true,role:'student',profile,workshops:[
    {slug:'third-secondary-term-2-lecture-1'},
    {slug:'third-secondary-term-2-lecture-5'},
    {slug:'third-secondary-term-2-lesson-1-review-35'},
    {slug:'third-secondary-term-2-torque-galvanometer-review',title:'ورشة إتقان عزم الازدواج والجلفانومتر'}
   ]}};
   return {data:{ok:true}};
  }},
  storage:{from:()=>({getPublicUrl:(key)=>({data:{publicUrl:'/synthetic/'+key}})})}
 }
}`;

test('real browser: Chapter 2 groups the eligible activities and opens their original pages',async()=>{
 const out=mkdtempSync(join(tmpdir(),'yr-lesson2-workspace-'));
 let server,browser;
 try{
  execFileSync(process.execPath,['tools/build_pages_artifact.mjs',out],{cwd:root,stdio:'pipe',timeout:60000});
  assert.ok(existsSync(join(out,'student.html')));
  server=createServer((req,res)=>{
   const u=new URL(req.url||'/','http://127.0.0.1');
   const pathname=decodeURIComponent(u.pathname);
   const file=resolve(out,'.'+pathname);
   if(!file.startsWith(out+sep)||!existsSync(file)){res.writeHead(404).end('not found');return}
   const ext=extname(file);
   const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg'};
   res.writeHead(200,{'content-type':types[ext]||'application/octet-stream','cache-control':'no-store'});
   res.end(readFileSync(file));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||chromium.executablePath(),args:['--no-sandbox']});
  for(const legacy of [false,true]){
   const page=await browser.newPage({viewport:legacy?{width:390,height:844}:{width:1280,height:900}});
   const failures=[];
   page.on('pageerror',e=>failures.push(e.message));
   await page.route('https://cdn.jsdelivr.net/**',route=>route.fulfill({
    status:200,contentType:'text/javascript',
    body:route.request().url().endsWith('/supabase.min.js')
     ?fakeSupabase.replace('export function createClient','window.supabase={createClient}; function createClient')
     :fakeSupabase
   }));
   await page.route('https://fonts.googleapis.com/**',route=>route.abort());
   const origin='http://127.0.0.1:'+server.address().port;
   const enterChapter=async(pending=false,pendingL3=false)=>{
    const query=new URLSearchParams();
    if(legacy)query.set('legacy_grade','1');
    if(pending)query.set('pending_homework','1');
    if(pendingL3)query.set('pending_l3_homework','1');
    await page.goto(origin+'/student.html?'+query,{waitUntil:'domcontentloaded'});
    await page.locator('#dashboardView').waitFor({state:'visible',timeout:20000});
    await page.locator('[data-yr-go="learning"]:visible').first().click();
    await page.locator('[data-yr-panel="learning"][data-yr-chapter="2"]:visible').first().click();
   };
   const home=page.locator('#yrHomeNext');
   for(const mode of ['review','urgent','required','ready','reopened','complete']){
    await page.goto(origin+'/student.html?home_case='+mode+(legacy?'&legacy_grade=1':''),{waitUntil:'domcontentloaded'});
    await home.locator('.yrMissionGrid').waitFor({state:'visible'});
    await home.locator('.yrMissionMasteryStats').waitFor({state:'visible'});
    const book=home.locator('[data-mission-category="book"]'),klass=home.locator('[data-mission-category="class"]'),homeworkTile=home.locator('[data-mission-category="home"]');
    const pendingCount=['urgent','required','reopened'].includes(mode)?2:mode==='ready'?1:0;
    assert.equal(await home.locator('.yrMissionRing').getAttribute('aria-valuenow'),String(Math.round((8-pendingCount)*100/8)));
    assert.equal(await klass.locator('.yrMissionNumber').innerText(),'0');
    assert.equal(await book.locator('.yrMissionNumber').innerText(),pendingCount?'1':'0');
    assert.equal(await homeworkTile.locator('.yrMissionNumber').innerText(),pendingCount===2?'1':'0');
    assert.equal(await home.locator('.yrMissionMasteryBar').getAttribute('aria-valuenow'),mode==='complete'?'100':'60');
    assert.equal(await home.locator('.yrMissionMasteryStats .yrMissionNumber').allTextContents().then(v=>v.join(',')),mode==='complete'?'10,10,0':'10,6,4');
    assert.match(await home.innerText(),/تقييمك مستني تسجيل سجل الحضور، درجات كويز/);
    assert.doesNotMatch(await home.innerText(),/[٠-٩]/);
    const afterHero=await home.evaluate(el=>el.previousElementSibling.classList.contains('yrDashboardHero')&&el.getBoundingClientRect().top>=el.previousElementSibling.getBoundingClientRect().bottom);
    assert.equal(afterHero,true);
    if(mode==='required'){
     assert.equal(await book.getAttribute('aria-expanded'),'true');
     assert.equal(await home.locator('.yrMissionDetail .yrMissionTask').count(),1);
     await homeworkTile.click();
     assert.equal(await homeworkTile.getAttribute('aria-expanded'),'true');
     assert.match(await home.locator('.yrMissionDetail').innerText(),/ورشة المحاضرة الأولى/);
     await klass.click();
     assert.match(await home.locator('.yrMissionDetail').innerText(),/أنجزت جميع المطلوبات/);
    }
    if(mode==='reopened'){
     assert.match(await home.locator('.yrMissionNext').innerText(),/واجب القوة المغناطيسية/);
     assert.match(await book.getAttribute('class'),/is-urgent/);
     await home.locator('.yrMissionNext').getByRole('button',{name:'استكمل الواجب',exact:true}).waitFor({state:'visible'});
    }
    if(mode==='ready')await home.locator('.yrMissionNext').getByRole('button',{name:'سلّم الآن',exact:true}).waitFor({state:'visible'});
    if(mode==='review')await home.locator('.yrMissionNext').getByRole('button',{name:'كمّل تصحيح أخطائك',exact:true}).waitFor({state:'visible'});
    if(mode==='complete')assert.match(await home.innerText(),/أنجزت كل المطلوب منك حتى الآن/);
    if(mode==='urgent'){
     await Promise.all([page.waitForURL(origin+'/lecture5-book-homework.html'),home.locator('.yrMissionNext').getByRole('button',{name:'ابدأ الواجب',exact:true}).click()]);
    }
   }
   await page.goto(origin+'/student.html'+(legacy?'?legacy_grade=1':''),{waitUntil:'domcontentloaded'});
   await page.locator('#yrHomeProgress [data-yr-source="openIndicators"]').waitFor({state:'visible'});
   assert.equal(await page.locator('#yrHomeProgress [data-yr-source="openCompleted"]').count(),0);
   const insightsEntry=page.locator('#yrHomeProgress [data-yr-source="openIndicators"]');
   assert.match(await insightsEntry.getAttribute('class'),/yrInsightsHomeCard/);
   assert.match(await insightsEntry.innerText(),/مؤشراتي/);
   // Reset the mock counter only: production enforces its limit atomically in SQL.
   await page.evaluate(()=>sessionStorage.removeItem('synthetic-notice-count'));
   await page.reload({waitUntil:'domcontentloaded'});
   const notice=page.locator('#yrInsightsUpdateNotice');
   await notice.waitFor({state:'visible'});
   assert.equal(await notice.locator('a').getAttribute('href'),'./beiny-beinak.html?new=1');
   await notice.getByRole('button',{name:'إغلاق الإشعار'}).click();
   assert.equal(await notice.count(),0);
   await page.reload({waitUntil:'domcontentloaded'});
   await notice.waitFor({state:'visible'});
   await notice.getByRole('button',{name:'جرّب مؤشراتي'}).click();
   assert.equal(await notice.count(),0);
   const insights=page.locator('#yrInsightsRoot');
   await insights.locator('.yi-score').waitFor({state:'visible'});
   assert.equal(await insights.locator('.yi-score').innerText(),'82.4%');
   assert.match(await insights.innerText(),/واجبات الكتاب/);
   await insights.getByRole('tab',{name:'الالتزام'}).click();
   assert.match(await insights.innerText(),/حصة الفصل الثاني فقط/);
   assert.doesNotMatch(await insights.innerText(),/حصة الفصل الأول فقط/);
   await insights.getByRole('tab',{name:'الاختبارات'}).click();
   assert.match(await insights.innerText(),/كويز الفصل الثاني فقط/);
   assert.match(await insights.innerText(),/قيد التسجيل/);
   assert.equal(await insights.locator('.yi-absent-dot').count(),1);
   await insights.getByRole('tab',{name:'المنصة'}).click();
   assert.match(await insights.innerText(),/75%/);
   assert.match(await insights.innerText(),/100%/);
   await insights.locator('#yiCycle').selectOption('00000000-0000-4000-8000-000000000001');
   await insights.locator('.yi-score').filter({hasText:'71.2%'}).waitFor({state:'visible'});
   assert.doesNotMatch(await insights.innerText(),/واجبات الكتاب/);
   await insights.getByRole('tab',{name:'الالتزام'}).click();
   assert.match(await insights.innerText(),/حصة الفصل الأول فقط/);
   assert.doesNotMatch(await insights.innerText(),/حصة الفصل الثاني فقط/);
   await page.goto(origin+'/student.html?insights_mismatch=1'+(legacy?'&legacy_grade=1':''),{waitUntil:'domcontentloaded'});
   await page.locator('#yrHomeProgress [data-yr-source="openIndicators"]').click();
   await insights.getByText(/تعذر تحميل الدورة المختارة/).waitFor();
   assert.doesNotMatch(await insights.innerText(),/99%/);
   await enterChapter();
   const chapter=page.locator('#yrLearningContent');
   await chapter.locator('summary', {hasText:'واجبات الفصل الثاني'}).waitFor({state:'visible',timeout:6000});
   assert.deepEqual(await chapter.locator('summary strong').allTextContents(),['ورش الفصل الثاني','واجبات الفصل الثاني']);
   assert.equal(await chapter.locator('[data-yr-source]:visible').count(),0);
   for(const [group,entries] of Object.entries(groups)){
    const disclosure=chapter.locator(`details[data-yr-chapter-group="${group}"]`);
    const summary=disclosure.locator('summary');
    await summary.press('Enter');
    const normalEntries=group==='workshops'?entries.filter(([id])=>['openLesson1Review35','openCh2TorqueGalvanometerReview'].includes(id)):entries;
    assert.deepEqual(await disclosure.locator('[data-yr-source]:visible').evaluateAll(items=>items.map(item=>item.dataset.yrSource)),normalEntries.map(([id])=>id));
    if(group==='workshops'){
     assert.equal(await disclosure.locator('.yrWorkshopPair').count(),2);
     const first=disclosure.locator('[data-yr-workshop-source="openUnifiedL1Workshop"]');
     assert.equal(await first.locator('[data-track]').count(),2);
     await first.getByText('تمت محاولة جميع الأجزاء').waitFor();
     await first.getByText(/مسودة 12 من 18/).waitFor();
    }
    if(group==='homework'){
     assert.match(await disclosure.locator('[data-yr-source="openLesson2BookHomework"]').innerText(),/115 سؤالًا/);
     assert.match(await disclosure.locator('[data-yr-source="openLesson3BookHomework"]').innerText(),/96 سؤالًا/);
    }
    await summary.press('Enter');
    assert.equal(await disclosure.locator('[data-yr-source]:visible').count(),0);
    for(const [id,path] of normalEntries){
     const isLastRoute=group==='homework'&&id===normalEntries.at(-1)[0];
     await summary.click();
     await Promise.all([page.waitForURL(origin+path,{timeout:12000}),disclosure.locator(`[data-yr-source="${id}"]`).click()]);
     if(!isLastRoute)await enterChapter();
    }
    if(group==='workshops'){
     for(const [id,slug] of [['openUnifiedL1Workshop','third-secondary-term-2-lecture-1'],['openCh2Lecture5Workshop','third-secondary-term-2-lecture-5']]){
      for(const track of ['class','home']){
       await enterChapter();
       const pair=chapter.locator(`[data-yr-workshop-source="${id}"]`);
       await chapter.locator('details[data-yr-chapter-group="workshops"] summary').click();
       await Promise.all([
        page.waitForURL(origin+'/workshop.html?workshop='+slug+'&track='+track,{timeout:12000}),
        pair.locator(`[data-track="${track}"]`).click()
       ]);
      }
     }
     await enterChapter();
    }
   }
   await enterChapter();
   const workshopGroup=chapter.locator('details[data-yr-chapter-group="workshops"]');
   await workshopGroup.locator('summary').click();
   await workshopGroup.getByRole('button',{name:/لوحة شرف الفصل الثاني/}).click();
   await page.locator('#honorQuizStars').waitFor({state:'visible'});
   assert.equal(await page.locator('#honorTop10 .honorRankNum').count(),10);
   assert.equal(await page.locator('#honorTop10 .honorTopRow[data-place="10"]').count(),2);
   assert.equal(await page.locator('#honorPodium [data-place="2"] .podiumMember').count(),2);
   assert.equal(await page.locator('#honorQuizLeaders .honorLeaderRow[data-place="1"]').count(),2);
   assert.equal(await page.locator('#honorQuizLeaders .honorLeaderNo').count(),1);
   assert.equal(await page.locator('#honorRisers .honorRiser').count(),1);
   const personal=page.locator('#honorPersonalWrap');
   assert.match(await personal.innerText(),/كمّل 1 من الورش/);
   assert.match(await personal.innerText(),/سلّم 2 من الواجبات/);
   assert.match(await personal.innerText(),/18 من 40 درجة/);
   assert.match(await personal.innerText(),/درجات الكويزات لسه مستنية التسجيل/);
   await personal.getByRole('button',{name:'افتح الواجبات'}).click();
   await chapter.locator('details[data-yr-chapter-group="homework"][open]').waitFor({state:'visible'});
   assert.equal(await chapter.locator('details[data-yr-chapter-group="workshops"][open]').count(),1);
   await workshopGroup.getByRole('button',{name:/لوحة شرف الفصل الثاني/}).click();
   await personal.getByRole('button',{name:'افتح الورش'}).click();
   await chapter.locator('details[data-yr-chapter-group="workshops"][open]').waitFor({state:'visible'});
   await enterChapter(true);
   const homework=chapter.locator('details[data-yr-chapter-group="homework"]');
   await homework.locator('summary').click();
   await homework.locator('[data-yr-source="openLesson2BookHomework"]').waitFor({state:'visible'});
   assert.equal(await homework.locator('[data-yr-source="openLecture5BookHomework"]').count(),0);
   await homework.locator('[data-yr-source="openLesson3BookHomework"]').waitFor({state:'visible'});
   await enterChapter(false,true);
   await homework.locator('summary').click();
   await homework.locator('[data-yr-source="openLecture5BookHomework"]').waitFor({state:'visible'});
   assert.equal(await homework.locator('[data-yr-source="openLesson3BookHomework"]').count(),0);
   await homework.locator('[data-yr-source="openLesson4VoltmeterHomework"]').waitFor({state:'visible'});
   assert.equal(await homework.locator('[data-yr-source="openLesson4OhmmeterHomework"]').count(),0);
   for(const track of ['class','home']){
    await page.goto(origin+'/workshop.html?workshop=third-secondary-term-2-lecture-1&track='+track,{waitUntil:'domcontentloaded'});
    await page.locator('#review-only').waitFor({state:'visible'});
    assert.match(await page.locator('#answers').innerText(),/إجابتك المحفوظة: ب/);
    assert.equal(await page.locator('#answers input, #answers button').count(),0);
    assert.equal(await page.locator('#submission-box').isVisible(),false);
    assert.equal(await page.locator('#review-only a').getAttribute('href'),'student-ch2-mistakes.html');
   }
   await page.goto(origin+'/workshop.html?workshop=third-secondary-term-2-lecture-1&track=class&unfinished=1',{waitUntil:'domcontentloaded'});
   await page.locator('#answers .choice').first().waitFor({state:'visible'});
   assert.equal(await page.locator('#review-only').isVisible(),false);
   assert.equal(await page.locator('#answers .choice:enabled').count(),2);
   await page.goto(origin+'/lecture5-book-homework.html',{waitUntil:'domcontentloaded'});
   await page.locator('#results').waitFor({state:'visible'});
   assert.match(await page.locator('#results').innerText(),/إجابتك الأصلية: ب/);
   assert.equal(await page.locator('#workspace').isVisible(),false);
   assert.match(await page.locator('#results a').getAttribute('href'),/student-ch2-mistakes\.html/);
   await page.goto(origin+'/lecture1-homework.html?workshop=third-secondary-term-2-lesson-3-book-homework',{waitUntil:'domcontentloaded'});
   await page.locator('#results').waitFor({state:'visible'});
   assert.match(await page.locator('#results').innerText(),/إجابتك الأصلية: ب/);
   assert.equal(await page.locator('#workspace').isVisible(),false);
   assert.match(await page.locator('#results a').getAttribute('href'),/student-ch2-mistakes\.html/);
   assert.ok(!failures.some(x=>/SyntaxError|is not defined|Cannot access .* before initialization/.test(x)),failures.join('; '));
   await page.close();
  }
 }finally{
  if(browser)await browser.close();
  if(server)await new Promise(resolve=>server.close(resolve));
  rmSync(out,{recursive:true,force:true});
 }
});
