// Only presentation helpers. Official readiness and source rates come from the assessment engine.
export const number=v=>v==null||v===""||!Number.isFinite(Number(v))?null:Number(v);
export const format=v=>number(v)===null?"—":new Intl.NumberFormat("en-US",{maximumFractionDigits:1}).format(number(v));
export const percent=v=>number(v)===null?"—":format(v)+"%";
export const fraction=(a,b)=>format(a)+" / "+format(b);
export const sources=(cycle,m)=>{
 const w=cycle?.weights||{},isNew=w.assessment_model==="chapter2_sources";
 const known=!w.assessment_model||isNew;
 const defs=[["quizzes","الكويزات","quiz_ratio"],["platform",isNew?"ورش المنصة":"تدريبات المنصة","platform_score"],["attendance","الحضور","attendance_rate"],["homework","واجب الحصة","homework_rate"]];
 if(w.online_homework!=null)defs.push(["online_homework","واجبات الكتاب","online_homework_rate"]);
 const weightOK=known&&defs.every(([key])=>number(w[key])!==null&&number(w[key])>=0)&&Math.abs(defs.reduce((s,[key])=>s+number(w[key]),0)-100)<.001;
 return defs.map(([key,title,field])=>{const rate=number(m?.[field]),weight=weightOK?number(w[key]):null;return{key,title,rate,weight,points:rate!==null&&weight!==null?rate*weight/100:null,gap:rate!==null&&weight!==null?Math.max(0,weight-rate*weight/100):null}});
};
export const resultOf=t=>{
 const score=number(t?.score),max=number(t?.max_score);
 if(t?.status==="absent")return max>0?0:null;
 return t?.status==="scored"&&score!==null&&max>0?Math.round(score/max*1000)/10:null;
};
export function quizSummary(tests){
 const recorded=tests.map(t=>({...t,pct:resultOf(t)})).filter(t=>t.pct!==null);
 const earned=recorded.reduce((s,t)=>s+(t.status==="absent"?0:number(t.score)),0),possible=recorded.reduce((s,t)=>s+number(t.max_score),0);
 return {earned,possible,personal:possible>0?earned/possible*100:null,recorded:recorded.length,best:recorded.length?Math.max(...recorded.map(t=>t.pct)):null,latest:recorded.at(-1)?.pct??null,absent:recorded.filter(t=>t.status==="absent").length,pending:tests.length-recorded.length};
}
export const attendanceLabel=s=>s==="present"?"حضور":s==="absent"?"غياب":"لم يُسجّل";
export const homeworkLabel=s=>({mastered:"مكتمل بإتقان",done:"مكتمل",legacy_done:"مكتمل (سجل سابق)",partial:"ناقص",not_submitted:"لم يُسلّم"})[s]||"لم يُسجّل";
export const dateLabel=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}/.test(v)?v.slice(0,10):"—";
