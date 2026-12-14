const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
test('CH2 podium: real renderer, long names, ties, all ranks, responsive and dark',async()=>{
 const js=fs.readFileSync('student-ch2-exam-review.js','utf8');
 const html=fs.readFileSync('student-ch2-exam-review.html','utf8');
 const css=fs.readFileSync('student-ch2-exam-review.css','utf8');
 const start=js.indexOf('function podiumAward('),end=js.indexOf('function markNav(');
 assert.ok(start>=0&&end>start);
 const render=js.slice(start,end);
 const el=js.split('\n').find(l=>l.startsWith('function el('));
 const fmt=js.split('\n').find(l=>l.startsWith('const fmt='));
 const section=html.match(/<section class="panel honor-panel"[\s\S]*?<\/section>/)[0];
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
 for(const [width,mode] of [[1280,'light'],[390,'light'],[320,'light'],[1280,'dark'],[390,'dark']]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  await page.route('**/*',r=>r.abort());
  await page.setContent('<html dir="rtl" data-theme="'+mode+'"><style>'+css+'</style><main>'+section+'</main></html>');
  await page.addScriptTag({content:'const $=id=>document.getElementById(id);'+el+'\n'+fmt+'\n'+render});
  const leaders=[{place:1,name:'اختبار أول',score:59},{place:2,name:'الطالبة التجريبية صاحبة الاسم الرباعي الطويل',score:58},{place:2,name:'اختبار متعادل',score:58},{place:3,name:'اختبار ثالث',score:57},...Array.from({length:7},(_,i)=>({place:i+4,name:'اختبار '+(i+4),score:56-i})),{place:10,name:'متعادل عاشر',score:50}];
  await page.evaluate(data=>renderLeaders(data),{leaders});
  assert.equal(await page.locator('.honor-student').count(),12);
  assert.equal(await page.locator('.honor-row').count(),7);
  assert.equal(await page.locator('.second .honor-student').count(),2);
  assert.equal(await page.locator('.first .honor-score').innerText(),'59 / 60');
  assert.equal(await page.locator('.podium svg').count(),3);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await page.getByText('إجمالي المكرمين').count(),0);
  const a=await page.locator('.first').boundingBox(),b=await page.locator('.second').boundingBox(),c=await page.locator('.third').boundingBox();
  assert.ok(a.width>b.width&&a.y<b.y);
  if(width>600)assert.ok(b.x<a.x&&a.x<c.x);else assert.ok(a.y+a.height<b.y&&b.y===c.y);
  assert.equal(await page.locator('.first').evaluate(n=>getComputedStyle(n).animationName),'none');
  await page.evaluate(()=>renderLeaders({leaders:[{place:1,name:'أول',score:60},{place:1,name:'متعادل',score:60},{place:4,name:'رابع',score:55}]}));
  assert.equal(await page.locator('.first .honor-student').count(),2);
  assert.equal(await page.locator('.first .podium-title').innerText(),'أبطال الشامل');
  assert.equal(await page.locator('.honor-row').count(),1);
  await page.evaluate(()=>renderLeaders({leaders:[]}));
  assert.equal(await page.locator('.podium').count(),0);
  await page.close();
 }
 }finally{await browser.close()}
});
