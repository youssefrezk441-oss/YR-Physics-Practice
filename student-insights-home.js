// Independent home promotion; no academic state is written.
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const icon=(type)=>{
 const el=node("span","yrInsightsHomeIcon");el.setAttribute("aria-hidden","true");
 el.innerHTML=type==="chart"?'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 37h30M11 30V18h6v12M22 30V12h6v18M33 30V7h6v23"/><path d="m9 14 10-5 8 2 11-6"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m14 6-6 6 6 6"/></svg>';
 return el;
};
export function makeInsightsHomeCard(button){
 button.classList.add("yrInsightsHomeCard");
 const copy=node("span","yrInsightsHomeCopy");
 copy.append(node("span","yrInsightsHomeEyebrow","رحلة تطوّر أدائك"),node("strong","","مؤشراتي"),node("small","","شوف مستواك في كل فصل واعرف نقاط قوتك وفرص تحسّنك."));
 const action=node("span","yrInsightsHomeAction");action.append(node("span","","اكتشف تقدّمك"),icon("arrow"));
 button.replaceChildren(icon("chart"),copy,action);return button;
}
export function mountInsightsNotice({sb,eligible,openInsights}){
 let visitToken=null,owner=null,claimed=false,finished=false,busy=false,epoch=0;
 const remove=()=>document.getElementById("yrInsightsUpdateNotice")?.remove();
 const reset=()=>{epoch++;owner=null;visitToken=null;claimed=false;finished=false;busy=false;remove()};
 const onHome=()=>eligible()&&!document.hidden&&!document.getElementById("dashboardView")?.classList.contains("hidden")&&!!document.getElementById("yrHomeProgress");
 function render(){
  if(!claimed||finished||!onHome()||document.getElementById("yrInsightsUpdateNotice"))return;
  const host=document.getElementById("yrHomeProgress"),box=node("aside","yrInsightsNotice");box.id="yrInsightsUpdateNotice";box.setAttribute("aria-label","تحديث جديد في مؤشراتي");
  const copy=node("div","yrInsightsNoticeCopy"),title=node("strong","","مؤشراتك لبست حُلّة جديدة! ✨");
  copy.append(node("span","yrInsightsNoticeTag","جديد على المنصة"),title,node("p","","دلوقتي تقدر تشوف التزامك ونتايجك وتطوّرك في كل فصل لوحده. جرّبها وقولّي: إيه اللي عجبك؟ وإيه اللي تحب نطوّره؟ رأيك بيفرق معايا ❤️"));
  const actions=node("div","yrInsightsNoticeActions"),see=node("button","yrInsightsNoticePrimary","جرّب مؤشراتي"),say=node("a","yrInsightsNoticeLink","قول رأيك في بيني وبينك"),close=node("button","yrInsightsNoticeClose","×");
  see.type=close.type="button";say.href="./beiny-beinak.html?new=1";close.setAttribute("aria-label","إغلاق الإشعار");
  close.onclick=()=>{finished=true;remove()};see.onclick=()=>{finished=true;remove();openInsights()};say.addEventListener("click",()=>{finished=true;remove()});
  actions.append(see,say);box.append(copy,actions,close);host.insertAdjacentElement("beforebegin",box);
 }
 async function refresh(){
  if(!onHome()||finished||busy||typeof sb.rpc!=="function")return;
  if(claimed){render();return}
  busy=true;const ticket=epoch;
  try{
   const {data:{session}}=await sb.auth.getSession(),uid=session?.user?.id;
   if(ticket!==epoch||!uid||!onHome())return;
   if(owner&&owner!==uid){reset();return}
   owner=uid;visitToken??=crypto.randomUUID();
   const {data,error}=await sb.rpc("claim_student_insights_notice",{p_visit_token:visitToken});
   const {data:{session:again}}=await sb.auth.getSession();
   if(ticket!==epoch||again?.user?.id!==uid)return;
   if(error){finished=true;return}
   claimed=data===true;finished=!claimed;render();
  }catch{if(ticket===epoch)finished=true}
  finally{if(ticket===epoch)busy=false}
 }
 sb.auth.onAuthStateChange((event,session)=>{const uid=session?.user?.id||null;if(event==="SIGNED_OUT"||(owner&&owner!==uid))reset();});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)void refresh()});
 return {refresh,reset};
}
