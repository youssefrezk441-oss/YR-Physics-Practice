const origin="https://youssefrezk441-oss.github.io";
const url=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const secret=Deno.env.get("STUDENT_REGISTRATION_TURNSTILE_SECRET")||"",sitekey=Deno.env.get("STUDENT_REGISTRATION_TURNSTILE_SITE_KEY")||"";
const ready=()=>secret.length>=8&&sitekey.length>=8&&!/^[123]x0{15}/.test(secret)&&! /^[123]x0{15}/.test(sitekey)&&!!service&&!!url;
const encoder=new TextEncoder();
const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,"0")).join("");
const hash=async(s:string)=>hex(await crypto.subtle.digest("SHA-256",encoder.encode(s)));
async function ipHash(req:Request){const ip=[req.headers.get("cf-connecting-ip"),req.headers.get("x-real-ip"),req.headers.get("x-forwarded-for")?.split(",").at(-1)].map(x=>(x||"").trim()).find(x=>/^[a-f0-9:.]{3,64}$/i.test(x))||"unknown";const k=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return hex(await crypto.subtle.sign("HMAC",k,encoder.encode("by-guest-ip:"+ip)))}
const response=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"content-type,apikey","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin","X-Content-Type-Options":"nosniff"}});
async function rpc(act:string,p:Record<string,unknown>={}){const r=await fetch(url+"/rest/v1/rpc/by_guest_service",{method:"POST",headers:{"Content-Type":"application/json",apikey:service,Authorization:"Bearer "+service},body:JSON.stringify({act,p}),signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error("backend");return await r.json()}
async function captcha(token:unknown){if(typeof token!=="string"||token.length<1||token.length>2048)return false;const r=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret,response:token}),signal:AbortSignal.timeout(8000)});const d=await r.json();return r.ok&&d.success===true&&d.hostname==="youssefrezk441-oss.github.io"&&d.action==="by_guest";}
Deno.serve(async req=>{if(req.method==="OPTIONS")return response(null);if(req.method!=="POST")return response({error:"method"},405);if(req.headers.get("origin")&&req.headers.get("origin")!==origin)return response({error:"forbidden"},403);
try{if(!ready())return response({error:"disabled"},503);const len=Number(req.headers.get("content-length")||0);if(len>20000)return response({error:"invalid"},400);const reader=req.body?.getReader();if(!reader)return response({error:"invalid"},400);let n=0;const decoder=new TextDecoder();let raw="";while(true){const x=await reader.read();if(x.done)break;n+=x.value.byteLength;if(n>20000){await reader.cancel();return response({error:"invalid"},400)}raw+=decoder.decode(x.value,{stream:true})}raw+=decoder.decode();let b;try{b=JSON.parse(raw)}catch{return response({error:"invalid"},400)}if(!b||typeof b!=="object"||Array.isArray(b))return response({error:"invalid"},400);
if(b.action==="config"){const s=await rpc("status");return response({enabled:s.enabled===true,sitekey:s.enabled?sitekey:null,captcha_ready:true})}
if(!["create","get","send"].includes(b.action))return response({error:"invalid"},400);
const ip_hash=await ipHash(req);const gate=await rpc("gate",{ip_hash});if(gate.error)return response(gate,gate.error==="rate"?429:503);
const code=typeof b.code==="string"?b.code.replace(/[\s-]/g,"").toLowerCase():"";if(!/^[a-f0-9]{32}$/.test(code))return response({error:"not_found"},404);
const p:Record<string,unknown>={ip_hash,code_hash:await hash(code)};
if(b.action==="get"){if(Number.isSafeInteger(b.before)&&b.before>0)p.before=b.before}
else{if(typeof b.body!=="string"||!b.body.trim()||Array.from(b.body).length>3000||typeof b.key!=="string"||!/^[a-f0-9-]{36}$/i.test(b.key))return response({error:"invalid"},400);if(!await captcha(b.captcha))return response({error:"captcha"},403);p.body=b.body;p.key=b.key;if(b.action==="create"){p.identity_mode=b.identity_mode;p.name=typeof b.name==="string"?b.name:"";}}
const out=await rpc(b.action,p);const statuses:Record<string,number>={rate:429,invalid:400,not_found:404,restricted:403,disabled:503};return response(out,out.error?(statuses[out.error]||400):200);
}catch{return response({error:"unavailable"},503)}});
