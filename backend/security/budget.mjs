// One persistent global object, one reservation per attempted inference.
export const DAILY_LIMIT=100;
export const MINUTE_LIMIT=5;
export const JUMBULA_DAILY_LIMIT=200;
export const JUMBULA_MINUTE_LIMIT=20;
export function reserve(previous, now) {
 const day=Math.floor(now/86400000), minute=Math.floor(now/60000);
 const daily=previous?.day===day?previous.daily:0;
 const perMinute=previous?.minute===minute?previous.perMinute:0;
 if(daily>=DAILY_LIMIT||perMinute>=MINUTE_LIMIT)return null;
 return {day,minute,daily:daily+1,perMinute:perMinute+1};
}
export function reserveJumbulaRead(previous,now,cost=4){
 if(!Number.isInteger(cost)||![4,5].includes(cost))return null;
 const day=Math.floor(now/86400000),minute=Math.floor(now/60000);
 const daily=previous?.day===day?previous.daily:0;
 const perMinute=previous?.minute===minute?previous.perMinute:0;
 if(daily+cost>JUMBULA_DAILY_LIMIT||perMinute+cost>JUMBULA_MINUTE_LIMIT)return null;
 return {day,minute,daily:daily+cost,perMinute:perMinute+cost};
}
export class InferenceBudget {
 constructor(ctx){this.storage=ctx.storage;}
 async fetch(request){
  const path=new URL(request.url).pathname;
  if(request.method!=='POST'||!['/reserve','/reserve-jumbula'].includes(path))return new Response(null,{status:404});
  let key='budget',limit=reserve,cost=1;
  if(path==='/reserve-jumbula'){
   let body;try{body=await request.json();}catch{return new Response(null,{status:400});}
   if(!body||typeof body.tenantKey!=='string'||!/^[a-z0-9][a-z0-9-]{0,39}$/.test(body.tenantKey)||![4,5].includes(body.units))return new Response(null,{status:400});
   key='jumbula-read-budget';limit=reserveJumbulaRead;cost=body.units;
  }
  const allowed=await this.storage.transaction(async tx=>{
   const next=limit(await tx.get(key),Date.now(),cost);
   if(!next)return false;
   await tx.put(key,next);return true;
  });
  return new Response(null,{status:allowed?204:429});
 }
}
export async function authorizeInference(request,env){
 if(request.method!=='POST')return false;
 const url=new URL(request.url);
 if(!/^\/api\/demo\/(brightkids|future-minds)\/chat$/.test(url.pathname))return false;
 if(request.headers.get('Sec-Fetch-Site')==='cross-site')return false;
 const origin=request.headers.get('Origin');
 if(origin!==null&&origin!==url.origin)return false;
 // Private smoke-test capability only; never place this secret in a public widget.
 const key=env.DEMO_AI_SECRET;
 if(typeof key!=='string'||key.length<32||request.headers.get('Authorization')!=='Bearer '+key||!env.INFERENCE_BUDGET)return false;
 try{
  const stub=env.INFERENCE_BUDGET.get(env.INFERENCE_BUDGET.idFromName('global-v1'));
  const r=await stub.fetch('https://budget.internal/reserve',{method:'POST'});
  return r.status===204;
 }catch{return false;}
}
