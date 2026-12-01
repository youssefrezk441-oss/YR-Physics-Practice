// Fictional screen-preview data. Never written to assessment, homework or honor tables.
const DEMO_ID="7dc77968-1558-42a5-babb-bd218669ffd2";
export const isVideoDemo=u=>u?.id===DEMO_ID&&u?.app_metadata?.role==="student"&&u?.app_metadata?.demo_account===true;
const w2={assessment_model:"chapter2_sources",attendance:10,homework:10,quizzes:40,platform:30,online_homework:10};
const w1={attendance:10,homework:20,quizzes:40,platform:30};
const cycles=[
 {id:"00000000-0000-4000-8000-00000000d003",code:"CHAPTER2-2026-G3-01",title:"الفصل الثاني — رحلة التقييم",status:"open",archived:false,weights:w2},
 {id:"00000000-0000-4000-8000-00000000d002",code:"CHAPTER1-2026-G3-01",title:"الفصل الأول — رحلة التقييم",status:"frozen",archived:true,weights:w1},
 {id:"00000000-0000-4000-8000-00000000d001",code:"FOUNDATION-2026-G3-01",title:"الدورة التأسيسية",status:"frozen",archived:true,weights:w1}
];
const chapters=["المجال المغناطيسي للسلك المستقيم","الملف الدائري","الملف اللولبي","القوة المغناطيسية","القوة بين سلكين","عزم الازدواج","الجلفانومتر","الأميتر","الفولتميتر","الأجهزة الكهربائية"];
const older=["التيار والمقاومة","توصيل المقاومات","قانون أوم","القدرة الكهربائية","قانون أوم للدائرة المغلقة","قانونا كيرشوف","تدريبات الدرس","مراجعة الفصل"];
const foundations=["القياس","الوحدات","العلاقات الرياضية","الرسوم البيانية","المهارات الحسابية","المراجعة"];
const dates2=["2026-10-29","2026-11-01","2026-11-04","2026-11-08","2026-11-11","2026-11-15","2026-11-18","2026-11-22","2026-11-25","2026-11-29"];
const dates1=["2026-08-22","2026-08-29","2026-09-05","2026-09-12","2026-09-19","2026-09-26","2026-10-03","2026-10-07"];
const dates0=["2026-08-01","2026-08-02","2026-08-03","2026-08-05","2026-08-06","2026-08-08"];
export function demoHome(){
 return {assessment:{ranked:false,attendance:{total:10,present:9},classroom_homework:{total:10,pending:0},quizzes:{taken:9,pending:0},homework:{submitted:7,counted:8},workshops:{completed:4,counted:4},tasks:{total:15,completed:12,pending:3,by_category:{class:{total:3,completed:3,pending:0},home:{total:3,completed:2,pending:1},book:{total:8,completed:7,pending:1},review:{total:1,completed:0,pending:1}}},pending:[
  {kind:"homework",slug:"third-secondary-term-2-lesson-4-ammeter-homework",title:"واجب الأميتر",saved_choices:30,remaining_choices:12},
  {kind:"workshops",slug:"third-secondary-term-2-lecture-5",track:"home",title:"ورشة المحاضرة الخامسة — ورشة الواجب"},
  {kind:"workshops",slug:"third-secondary-term-2-torque-galvanometer-review",track:"home",title:"ورشة إتقان عزم الازدواج والجلفانومتر"}
 ]},mistakes:{total_mistakes:25,corrected:16,self_reviewed:2,remaining:7},unavailable:false};
}
export function demoInsights(body){
 if(body?.action==="catalog")return{ok:true,cycles:cycles.map(c=>({...c}))};
 const i=cycles.findIndex(c=>c.id===body?.cycle_id);if(body?.action!=="detail"||i<0)return{error:"cycle_not_available"};
 const cycle=cycles[i],titles=[chapters,older,foundations][i],dates=[dates2,dates1,dates0][i],marks=[[6,0,8,8,9,9,9,10,10,10],[5,0,6,7,7,8,8,9],[5,0,6,7,7,8]][i];
 const hw=["mastered","done","mastered","mastered","partial","mastered","done","mastered","mastered","mastered"];
 const sessions=titles.map((title,j)=>({session_id:"demo-session-"+i+"-"+j,session_date:dates[j],session_number:j+1,title,has_homework:true,attendance:j===1?"absent":"present",homework_status:hw[j],linked_book_homework:false})).reverse();
 // Fictional, internally consistent values, separate from official engine data.
 const quizEarned=marks.reduce((a,b)=>a+b,0),quizPossible=marks.length*10,quizRate=Math.round(quizEarned/quizPossible*1000)/10;
 const tests=titles.map((title,j)=>({test_id:"demo-test-"+i+"-"+j,test_name:"كويز "+title,session_date:dates[j],session_number:j+1,max_score:10,status:j===1?"absent":"scored",score:marks[j]}));
 const rates={mastered:100,done:80,partial:50};
 const homeworkRate=Math.round(sessions.reduce((sum,s)=>sum+rates[s.homework_status],0)/sessions.length*10)/10;
 const attendanceRate=Math.round((sessions.length-1)/sessions.length*1000)/10;
 const platformRate=[75,65,60][i],bookRate=87.5;
 const readiness=Math.round((quizRate*.4+platformRate*.3+attendanceRate*.1+homeworkRate*(i===0?.1:.2)+(i===0?bookRate*.1:0))*10)/10;
 const metrics={readiness_score:readiness,data_complete:true,attendance_rate:attendanceRate,total_sessions:sessions.length,present:sessions.length-1,absent:1,homework_rate:homeworkRate,homework_known:sessions.length,homework_unknown:0,quiz_ratio:quizRate,quiz_earned:quizEarned,quiz_possible:quizPossible,quiz_scored:marks.length-1,quiz_absent:1,quiz_pending:0,platform_score:platformRate,platform_completed:i===0?4:3,platform_available:4,platform_completion_rate:i===0?100:75,platform_quality_ratio:i===0?75:Math.round(platformRate/0.75*10)/10,platform_best_score_sum:platformRate*4,platform_total_possible:400,pending_platform_attempts:0,pending_essay_answers:0,online_homework_rate:i===0?bookRate:null,online_homework_submitted:i===0?7:null,online_homework_available:i===0?8:null,online_homework_counted:i===0?8:null,workshop_counted:i===0?4:null};
 const comprehensive=i===0?null:{title:"الامتحان الشامل — مثال للعرض",status:"scored",score:i===1?42:38,max_score:50,percentage:i===1?84:76};
 return{ok:true,cycle:{...cycle},metrics,sessions,tests,comprehensive,details_source:"demo_only"};
}
export function demoHonor(selection={}){
 const pick=cycles.find(c=>[c.id,c.code].includes(selection.grade3))||cycles[0];
 const names=["طالب العرض 01","طالب العرض 02","طالب العرض 03","طالب العرض 04","طالب العرض 05","طالب العرض 06","طالب العرض 07","طالب العرض 08","طالب العرض 09","طالب العرض 10"];
 const top10=names.map((full_name,i)=>({rank:i+1,full_name,group_code:"عرض",center_name:"عرض تجريبي",overall:98-i,readiness_score:98-i,quiz_score:98-i,attendance_rate:100,homework_score:95,platform_score:93,badges:i<3?["متفوق"]:[]}));
 const grade={cycle:pick,label:"الصف الثالث الثانوي",phase:"readiness",source:"demo",archived:pick.archived,stats:{students:10,eligible:10,participants:10,highest:98,readiness_ready:10},challenge:"معاينة توضيحية بأسماء افتراضية فقط — لا تمثل لوحة الشرف الفعلية.",top10,podium:top10.slice(0,3),leaders:{quizzes:top10.slice(0,4),readiness:top10.slice(0,3),platform:top10.slice(0,3),comprehensive:[]},risers:top10.slice(4,7).map((x,i)=>({...x,rank:i+1,improvement:18-i*3,latest_test:92-i,previous_average:74+i*2})),groups:[],awards:{},personal:null};
 return{ok:true,profile:{role:"student",grade_key:"grade3",student_code:"DEMO3-001",full_name:"حساب تجريبي",group_code:"DEMO3"},available_cycles:{grade3:cycles},grades:{grade3:grade}};
}
