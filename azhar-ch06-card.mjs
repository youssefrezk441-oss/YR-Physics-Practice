// Invoke only on authenticated home / review views. Fail closed on RPC error or stale auth epoch.
import {sb} from './student-identity-api.js';
let generation=0;
export function clearAzharCh06Cards(){generation++;document.querySelectorAll('[data-azhar-ch06-card]').forEach(e=>e.remove())}
export async function mountAzharCh06Card(host){if(!host||!host.isConnected)return false;const ticket=generation;host.querySelectorAll('[data-azhar-ch06-card]').forEach(x=>x.remove());const [{data,error},four,five,three,two,one]=await Promise.all(['06','04','05','03','02','01'].map(id=>sb.rpc('azhar_ch'+id+'_available')));if(error||data!==true||!host.isConnected||ticket!==generation)return false;const a=document.createElement('a');a.dataset.azharCh06Card='1';a.href='./azhar-review-ch06.html';a.style.cssText='display:block;padding:18px;margin:12px 0;border:1px solid #c3d5e4;border-radius:12px;background:#102b46;color:white;text-decoration:none;text-align:right';const title=document.createElement('strong');title.textContent='مراجعة الفصل السادس — قوانين الغازات';const info=document.createElement('div');info.textContent='شرح تفاعلي · تدريبات · امتحان أزهري';info.style.marginTop='8px';a.append(title,info);host.querySelectorAll('[data-azhar-ch06-card]').forEach(x=>x.remove());const hero=host.querySelector('.yrDashboardHero');if(hero)hero.insertAdjacentElement('afterend',a);else host.prepend(a);for(const [id,label] of [['05','مراجعة الفصل الخامس — الضغط وتطبيقاته'],['04','مراجعة الفصل الرابع — الكثافة والسريان واللزوجة'],['03','مراجعة الفصل الثالث — القوة والحركة'],['02','مراجعة الفصل الثاني — الحركة'],['01','مراجعة الفصل الأول — القياس الفيزيائي']]){
 if(({'01':one,'02':two,'03':three,'04':four,'05':five}[id]).data!==true)continue;const link=a.cloneNode(true);link.href='./azhar-review-ch'+id+'.html';link.querySelector('strong').textContent=label;link.querySelector('div').textContent='تدريب واختبار • 15 سؤالًا في 40 دقيقة';a.parentNode.insertBefore(link,a.parentNode.querySelector('[data-azhar-ch06-card]'))
}

let live=false;
try {live=(await sb.rpc('azhar_v2_ch01_available')).data===true} catch {}
if(ticket!==generation||!host.isConnected||!a.parentNode)return false;
if(live){
 const v=a.cloneNode(true);
 v.href='./azhar-v2.html';
 v.style.background='#125452';
 v.querySelector('strong').textContent='مراجعة الأزهر • الإصدار الثاني';
 v.querySelector('div').textContent='اختر فصلك من الفصول الستة للتدريب والاختبار المستقل';
 a.parentNode.insertBefore(v,a.parentNode.querySelector('[data-azhar-ch06-card]'));
}
if (host.id === 'dashboardView') {
  const notice = document.createElement('button');
  notice.type = 'button';
  notice.dataset.azharCh06Card = 'notice';
  notice.dataset.yrGo = 'review';
  notice.style.cssText = 'order:-5;display:flex;flex-wrap:wrap;align-items:center;gap:10px;width:100%;box-sizing:border-box;text-align:right;cursor:pointer;font:inherit;background:#fff6dc;color:#17364b;border:1px solid #dfbc66;border-inline-start:5px solid #b97a14;border-radius:16px;padding:14px 16px;margin:0 0 14px';
  const bell = document.createElement('span');
  bell.setAttribute('aria-hidden','true');
  bell.innerHTML = '<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="#905410" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10a7 7 0 0 1 14 0c0 5 2 6 2 7H3c0-1 2-2 2-7ZM10 20a2.5 2.5 0 0 0 4 0M12 1v2"/></svg>';
  const copy = document.createElement('span');
  copy.style.cssText = 'flex:1 1 170px;line-height:1.6;font-weight:700';
  copy.textContent = live ? 'الإصدار الثاني من مراجعات الأزهر متاح للفصول الستة' : [one,two,three,four,five].every(x=>x.data===true)
    ? 'ورش مراجعة الفصول الستة متاحة الآن'
    : 'ورش مراجعة الأزهر متاحة الآن';
  const action = document.createElement('span');
  action.style.cssText = 'margin-inline-start:auto;background:#124f50;color:white;font-size:15px;font-weight:700;padding:8px 14px;border-radius:10px';
  action.textContent = 'افتح مراجعتي ←';
  notice.append(bell, copy, action);
  host.prepend(notice);
}
return true;
}
