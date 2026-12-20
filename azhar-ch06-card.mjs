// Invoke only on authenticated home / review views. Fail closed on RPC error or stale auth epoch.
import {sb} from './student-identity-api.js';
let generation=0;
export function clearAzharCh06Cards(){generation++;document.querySelectorAll('[data-azhar-ch06-card]').forEach(e=>e.remove())}
export async function mountAzharCh06Card(host){if(!host||!host.isConnected)return false;const ticket=generation;host.querySelectorAll('[data-azhar-ch06-card]').forEach(x=>x.remove());const {data,error}=await sb.rpc('azhar_v2_ch01_available');
if(error||data!==true||!host.isConnected||ticket!==generation)return false;
if(host.id!=='dashboardView'){
 const card=document.createElement('section');
 card.dataset.azharCh06Card='review';
 card.style.cssText='padding:18px;margin:12px 0;border-radius:14px;background:#102b46;color:white;text-align:right';
 const title=document.createElement('strong');
 title.textContent='مراجعات الفيزياء • الثاني الثانوي الأزهري';
 const info=document.createElement('p');info.textContent='اختر الفصل لبدء التدريب أو استكمال محاولتك، ثم افتح اختبار الفصل.';
 const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:10px';
 ['القياس الفيزيائي','الحركة في خط مستقيم','القوة والحركة','الكثافة والسريان واللزوجة','الضغط وتطبيقاته','قوانين الغازات'].forEach((label,i)=>{
 const link=document.createElement('a');link.href='./azhar-review.html?c='+(i+1);
 link.style.cssText='display:block;background:#f1f8fa;color:#104646;padding:13px;border-radius:9px;text-decoration:none;font-weight:700';
 link.textContent=(i+1)+' · '+label;grid.append(link)});
 card.append(title,info,grid);
 host.querySelectorAll('[data-azhar-ch06-card]').forEach(x=>x.remove());host.prepend(card);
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
  copy.textContent = 'مراجعات الأزهر • تدريبات واختبارات الفصول الستة';
  const action = document.createElement('span');
  action.style.cssText = 'margin-inline-start:auto;background:#124f50;color:white;font-size:15px;font-weight:700;padding:8px 14px;border-radius:10px';
  action.textContent = 'افتح مراجعتي ←';
  notice.append(bell, copy, action);
  host.querySelectorAll('[data-azhar-ch06-card]').forEach(x=>x.remove());host.prepend(notice);
}
return true;
}
