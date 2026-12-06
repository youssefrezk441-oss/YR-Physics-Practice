import {sb} from './student-identity-api.js';
let epoch=0;
const ids=['openCh2ReviewDemo','openCh2ReviewDemoSidebar','openCh2ReviewWorkspace'];
function hide(){for(const id of ids){const b=document.getElementById(id);if(b)b.style.setProperty('display','none','important')}}
function show(b){if(b)b.style.removeProperty('display')}
function go(){location.assign('./ch2-review-readiness.html?v=20261206-magnetic-force')}
function addLink(host,id,kind,before=null){
 if(!host)return null;
 let b=document.getElementById(id);if(b)return b;
 b=document.createElement('button');b.type='button';b.id=id;
 b.style.setProperty('display','none','important');
 if(kind==='sidebar'){
  const icon=document.createElement('span');icon.className='yrNavIcon';icon.textContent='🎯';
  const title=document.createElement('span');title.textContent='مراجعة الفصل الثاني';b.append(icon,title);
 }else{
  b.className='yrWorkspaceItem';b.style.marginBlock='12px';b.style.borderInlineStart='4px solid #ed8936';
  const icon=document.createElement('span');icon.className='yrWorkspaceItemIcon';icon.textContent='🎯';icon.setAttribute('aria-hidden','true');
  const body=document.createElement('span');const title=document.createElement('strong');title.textContent='مراجعة الفصل الثاني';
  const detail=document.createElement('small');detail.textContent='ورش إتقان الأفكار · لوحة الاستعداد';
  body.append(title,detail);const arrow=document.createElement('span');arrow.textContent='‹';arrow.setAttribute('aria-hidden','true');
  b.append(icon,body,arrow);
 }
 b.addEventListener('click',go);host.insertBefore(b,before);return b;
}
async function refresh(){
 const ticket=++epoch;hide();
 try{
  const {data,error}=await sb.auth.getUser();if(error||!data?.user)return;
  const {data:p,error:e}=await sb.from('student_profiles').select('grade_level,is_active').eq('user_id',data.user.id).maybeSingle();
  if(ticket!==epoch||e||!p?.is_active||!['الصف الثالث الثانوي','3 ثانوي'].includes(p.grade_level))return;
  // The old studentHomeGrid and desktop sidebar are hidden on phones.
  // Place the home link directly in the dashboard and the review link outside the rebuilt content.
  const home=document.getElementById('dashboardView');
  const review=document.getElementById('yrReviewView');
  show(addLink(home,ids[0],'workspace',home?.querySelector('.studentHomeGrid')||null));
  show(addLink(document.querySelector('.yrWorkspaceSidebar nav[aria-label="القائمة الرئيسية"]'),ids[1],'sidebar'));
  show(addLink(review,ids[2],'workspace',document.getElementById('yrReviewContent')));
 }catch(e){console.warn('Review navigation unavailable',e)}
}
document.addEventListener('yr:student-view',e=>{if(['dashboardView','yrReviewView'].includes(e.detail?.id))refresh()});
sb.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){++epoch;hide();return}setTimeout(refresh,0)});
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
refresh();
