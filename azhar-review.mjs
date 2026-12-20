import {sb} from './student-identity-api.js';
const chapter = new URLSearchParams(location.search).get('c') || '1';
if (!/^[1-6]$/.test(chapter)) throw Error('فصل غير متاح');
const prefix='azhar_v2_ch0'+chapter;
const chapterTitle=["","القياس الفيزيائي","الحركة في خط مستقيم","القوة والحركة","خواص الموائع المتحركة","خواص الموائع الساكنة","قوانين الغازات"][Number(chapter)];
const active=document.getElementById('tab'+chapter);
active.style.background='#f5d799';active.style.color='#142f42';active.setAttribute('aria-current','page');
document.getElementById('heading').textContent='مراجعة '+chapterTitle;

async function openChapter(){
 const {data:auth,error:authError}=await sb.auth.getSession();
 if(authError||!auth?.session){document.getElementById('status').textContent='سجّل الدخول من بوابة الطالب أولًا';return}
 const {data:resume,error}=await sb.rpc('azhar_resume_existing',{p_chapter:Number(chapter)});
 if(error||typeof resume!=='boolean')throw Error();
 if(resume)await import('./azhar-review-ch0'+chapter+'.mjs');
 else await import('./azhar-review-current.mjs');
}
openChapter().catch(()=>{document.getElementById('status').textContent='تعذر فتح المراجعة. تأكد من صلاحية الدخول وأعد تحميل الصفحة.'});
