import jpeg from 'npm:jpeg-js@0.4.4';
const get=k=>Deno.env.get(k), base=get('SUPABASE_URL'), key=get('SUPABASE_SERVICE_ROLE_KEY');
const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
const glyphs=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111','000000111000000'];
export function mark(bytes,code){
 const img=jpeg.decode(bytes,{useTArray:true,maxResolutionInMP:6,maxMemoryUsageInMB:80});
 const text=code+'-'+new Date().toISOString().slice(0,10).replaceAll('-','');
 for(let row=1;row<=3;row++)for(let j=0;j<text.length;j++){
 const glyph=glyphs[text[j]==='-'?10:Number(text[j])];
 for(let t=0;t<15;t++)if(glyph[t]==='1')for(let x=0;x<4;x++)for(let y=0;y<4;y++){
 const dx=Math.floor((img.width-16*text.length)*row/4)+j*16+(t%3)*4+x;
 const dy=Math.floor(img.height*row/4)+Math.floor(t/3)*4+y;
 const pos=(dy*img.width+dx)*4;
 for(let c=0;c<3;c++)img.data[pos+c]=img.data[pos+c]*.79+[18,58,92][c]*.21;
 }}
 return jpeg.encode(img,87).data;
}
export async function chapter(req){
 const origin=req.headers.get('Origin');
 if(!origin||origin!==(get('YR_PORTAL_ORIGIN')||'https://youssefrezk441-oss.github.io'))return new Response(null,{status:403});
 const h={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'private,no-store','Vary':'Origin','Content-Type':'application/json'};
 if(req.method==='OPTIONS')return new Response(null,{headers:h});
 const err=status=>new Response('{"error":"unavailable"}',{status,headers:h});
 try{
 const auth=req.headers.get('authorization');
 if(!auth?.startsWith('Bearer ')||req.method!=='POST')return err(401);
 const user=await fetch(base+'/auth/v1/user',{headers:{apikey:get('SUPABASE_ANON_KEY'),Authorization:auth}});
 if(!user.ok)return err(401);
 const {id:u,app_metadata:m}=await user.json();
 if(!u||m?.demo_account||m?.role==='admin')return err(403);
 const raw=await req.text();if(raw.length>160000)return err(413);
 const b=JSON.parse(raw);
 const res=await fetch(base+'/rest/v1/rpc/yr_ch03',{method:'POST',headers,body:JSON.stringify({u,b})});
 if(!res.ok)return err(409);
 const data=await res.json();
 if(b.action!=='page')return new Response(JSON.stringify({data}),{headers:h});
 if(!/^L[0-9]+$/.test(data.id)||!Number.isInteger(data.page))return err(400);
 const bytes=Uint8Array.from(atob(data.jpeg),c=>c.charCodeAt(0));
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(u+'|'+data.id));
 const code=String(new DataView(digest).getUint32(0)).padStart(10,'0');
 return new Response(mark(bytes,code),{headers:{...h,'Content-Type':'application/octet-stream','Content-Disposition':'inline'}});
 }catch{return err(400)}
}