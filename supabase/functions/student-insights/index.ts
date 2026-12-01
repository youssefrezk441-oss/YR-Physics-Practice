import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.105.0";
import postgres from "npm:postgres@3.4.7";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json; charset=utf-8","Cache-Control":"private, no-store"};
const keys=JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")??"{}");
const auth=createClient(Deno.env.get("SUPABASE_URL")??"",keys.default??Deno.env.get("SUPABASE_ANON_KEY")??"",{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const sql=postgres(Deno.env.get("SUPABASE_DB_URL")??"",{prepare:false,max:1,idle_timeout:20});
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const num=(v:any)=>v==null||v===""||!Number.isFinite(Number(v))?null:Number(v);
const grade3="الصف الثالث الثانوي";
const knownMetrics=["readiness_score","data_complete","attendance_rate","total_sessions","present","absent","homework_rate","homework_known","homework_unknown","quiz_ratio","quiz_earned","quiz_possible","quiz_scored","quiz_absent","quiz_pending","platform_score","platform_completed","platform_available","platform_completion_rate","platform_quality_ratio","platform_best_score_sum","platform_total_possible","pending_platform_attempts","pending_essay_answers","online_homework_rate","online_homework_submitted","online_homework_available","online_homework_counted","workshop_counted","snapshot_final_score"];
const cyclePublic=(c:any)=>({id:c.id,code:c.cycle_code,title:c.title,status:c.status,archived:c.archived,frozen_at:c.frozen_at??null,weights:c.weights??{},start_at:c.start_at,cutoff_at:c.cutoff_at});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const h=req.headers.get("Authorization")??"";
 if(!h.startsWith("Bearer "))return reply({error:"unauthorized"},401);
 try{
  const {data,error}=await auth.auth.getUser(h.slice(7));
  const user=data.user;
  if(error||!user)return reply({error:"unauthorized"},401);
  if(user.app_metadata?.role!=="student")return reply({error:"student_only"},403);
  let body:any;try{body=await req.json()}catch{return reply({error:"invalid_request"},400)}
  if(!body||!["catalog","detail"].includes(body.action))return reply({error:"invalid_action"},400);
  if(body.action==="detail"&&(typeof body.cycle_id!=="string"||!uuid.test(body.cycle_id)))return reply({error:"invalid_cycle"},400);
  // Only the JWT subject is used; request-provided student IDs are never read.
  return await sql.begin("isolation level repeatable read read only",async tx=>{
   const [profile]=await tx.unsafe("select p.is_active,p.grade_level,p.group_code,g.grade_level group_grade from public.student_profiles p left join public.student_groups g on g.group_code=p.group_code where p.user_id=$1::uuid",[user.id]);
   if(!profile?.is_active)return reply({error:"inactive_student"},403);
   if(![grade3,"3 ثانوي"].includes(String(profile.group_grade??profile.grade_level))||!/^[NK]3-/i.test(String(profile.group_code)))return reply({error:"grade_not_supported"},403);
   if(body.action==="catalog"){
    const cycles=await tx.unsafe(
     "with candidates as (select c.id,c.cycle_code,c.title,c.status,c.weights,c.start_at,c.cutoff_at, exists(select 1 from public.assessment_cycle_snapshots s where s.cycle_id=c.id) archived,(select max(s.frozen_at) from public.assessment_cycle_snapshots s where s.cycle_id=c.id) frozen_at from public.assessment_cycles c where c.grade_level=$1 and c.education_track='all' and c.start_at<=now()) select c.* from candidates c where case when c.archived then exists(select 1 from public.assessment_cycle_snapshots s where s.cycle_id=c.id and s.user_id=$2::text::uuid) when c.status='open' then exists(select 1 from private.assessment_cycle_metrics(c.id) m where m->>'user_id'=$2::text) else false end order by (c.status='open' and not c.archived) desc,c.start_at desc,c.id",[grade3,user.id]);
    return reply({ok:true,cycles:cycles.map(cyclePublic)});
   }
   const [c]=await tx.unsafe("select c.id,c.cycle_code,c.title,c.status,c.weights,c.start_at,c.cutoff_at,c.comprehensive_exam_id,exists(select 1 from public.assessment_cycle_snapshots s where s.cycle_id=c.id) archived,(select max(s.frozen_at) from public.assessment_cycle_snapshots s where s.cycle_id=c.id) frozen_at from public.assessment_cycles c where c.id=$1::uuid and c.grade_level=$2 and c.education_track='all' and c.start_at<=now()",[body.cycle_id,grade3]);
   if(!c||(!c.archived&&c.status!=="open"))return reply({error:"cycle_not_available"},404);
   const [row]=c.archived?await tx.unsafe("select metrics m from public.assessment_cycle_snapshots where cycle_id=$1::uuid and user_id=$2::uuid",[c.id,user.id]):await tx.unsafe("select m from private.assessment_cycle_metrics($1::uuid) m where m->>'user_id'=$2::text",[c.id,user.id]);
   if(!row?.m)return reply({error:"cycle_not_available"},404);
   const m=row.m;
   const metrics=Object.fromEntries(knownMetrics.map(k=>[k,k==="data_complete"?m[k]===true:num(m[k])]));
   const sessions=await tx.unsafe("select cs.id session_id,to_char(cs.session_date,'YYYY-MM-DD') session_date,cs.session_number,cs.title,cs.has_homework,sr.attendance,sr.homework_status,exists(select 1 from private.chapter2_assessment_homework_links l where l.session_id=cs.id) linked_book_homework from public.assessment_cycle_sessions l join public.class_sessions cs on cs.id=l.session_id join public.session_student_records sr on sr.session_id=cs.id and sr.user_id=$2::uuid where l.cycle_id=$1::uuid order by cs.session_date desc,cs.session_number desc,cs.id",[c.id,user.id]);
   const tests=await tx.unsafe("select ct.id test_id,ct.test_name,ct.test_type,ct.max_score,to_char(cs.session_date,'YYYY-MM-DD') session_date,cs.session_number,coalesce(sc.status,'not_recorded') status,case when sc.status='absent' then 0 when sc.status='scored' then sc.score end score from public.assessment_cycle_tests l join public.class_tests ct on ct.id=l.test_id join public.class_sessions cs on cs.id=ct.session_id join public.assessment_cycle_sessions sl on sl.cycle_id=l.cycle_id and sl.session_id=cs.id join public.session_student_records sr on sr.session_id=cs.id and sr.user_id=$2::uuid left join public.class_test_scores sc on sc.test_id=ct.id and sc.user_id=$2::uuid where l.cycle_id=$1::uuid and l.role='quiz' order by cs.session_date,ct.created_at,ct.id",[c.id,user.id]);
   let comprehensive:any=null;
   if(c.archived&&c.comprehensive_exam_id){
    comprehensive={title:m.snapshot_exam_title??"الامتحان الشامل",date:m.snapshot_exam_date??null,status:m.snapshot_comprehensive_status??"not_recorded",score:num(m.snapshot_comprehensive_earned),max_score:num(m.snapshot_comprehensive_max),percentage:num(m.snapshot_comprehensive_score)};
   }else if(c.comprehensive_exam_id){
    const [exam]=await tx.unsafe("select e.title,to_char(e.exam_date,'YYYY-MM-DD') date,e.status release_status,e.max_score,r.status,r.score from public.comprehensive_exams e left join public.comprehensive_exam_results r on r.exam_id=e.id and r.user_id=$2::uuid where e.id=$1::uuid",[c.comprehensive_exam_id,user.id]);
    if(exam?.release_status==="approved"){
     const score=exam.status==="absent"?0:exam.status==="scored"?num(exam.score):null;
     const max=num(exam.max_score);
     comprehensive={title:exam.title,date:exam.date,status:exam.status??"not_recorded",score,max_score:max,percentage:score!=null&&max!=null&&max>0?Math.round(score/max*1000)/10:null};
    }else if(exam)comprehensive={title:exam.title,date:exam.date,status:"awaiting_approval",score:null,max_score:null,percentage:null};
   }
   return reply({ok:true,cycle:cyclePublic(c),metrics,sessions,tests,comprehensive,details_source:c.archived?"historical_records":"live"});
  });
 }catch(e){console.error("student-insights",e instanceof Error?e.message:"unknown error");return reply({error:"server_error"},500)}
});
