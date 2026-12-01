import {sb} from "./student-identity-api.js";
export function createInsightsApi(){
 let generation=0,owner=null;
 async function request(body){
  const ticket=generation;
  const {data:{session}}=await sb.auth.getSession(),uid=session?.user?.id;
  if(!uid||ticket!==generation)throw Error("session_changed");
  if(owner&&owner!==uid){generation++;owner=null;throw Error("session_changed")}
  owner=uid;
  const {data,error}=await sb.functions.invoke("student-insights",{body});
  const {data:{session:current}}=await sb.auth.getSession();
  if(ticket!==generation||current?.user?.id!==uid)throw Error("session_changed");
  if(error||!data?.ok)throw Error(data?.error||"request_failed");
  if(body.action==="detail"&&data.cycle?.id!==body.cycle_id)throw Error("cycle_mismatch");
  return data;
 }
 return {catalog:()=>request({action:"catalog"}),detail:id=>request({action:"detail",cycle_id:id}),reset:()=>{generation++;owner=null}};
}
