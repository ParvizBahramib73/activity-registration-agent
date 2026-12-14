import {JumbulaWebConnectClient,validateWebConnectFilter} from '../integrations/jumbula/webconnect-client.mjs';
import {normalizeJumbulaCatalog} from '../integrations/jumbula/normalizer.mjs';
import {resolveJumbulaTenantConfig} from '../integrations/jumbula/tenant-config.mjs';
import {authorizeJumbulaConsole} from '../security/jumbula-console-auth.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','Pragma':'no-cache'}});
async function readJson(request,maxBytes=4096){
 const reader=request.body?.getReader();if(!reader)throw new Error('empty');
 let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel();throw new Error('too large');}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.byteLength;}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
async function reserveTenantRead(env,tenantKey){
 if(!env.INFERENCE_BUDGET)return false;
 try{
  const id=env.INFERENCE_BUDGET.idFromName('jumbula-read:'+tenantKey);
  const stub=env.INFERENCE_BUDGET.get(id);
  const response=await stub.fetch('https://budget.internal/reserve-jumbula',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tenantKey})});
  return response.status===204;
 }catch{return false;}
}
export function createJumbulaHandler({fetchImpl=globalThis.fetch}={}){
 return async(request,env={})=>{
  const url=new URL(request.url);
  const match=url.pathname.match(/^\/api\/internal\/jumbula\/([a-z0-9][a-z0-9-]{0,39})\/activities$/);
  if(!match)return json({error:'Not found'},404);
  if(env.JUMBULA_QA_ENABLED!=='true')return json({error:'Not found'},404);
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??''))return json({error:'JSON required'},415);
  if(!await authorizeJumbulaConsole(request,env))return json({error:'Unauthorized'},401);
  let body;try{body=await readJson(request);}catch{return json({error:'Invalid or oversized request'},400);}
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='filter'))return json({error:'Invalid request'},400);
  let tenant;try{tenant=resolveJumbulaTenantConfig(match[1],env.JUMBULA_TENANT_MAP);}catch{return json({error:'Tenant is not provisioned for QA'},404);}
  let filter;try{filter=validateWebConnectFilter(body.filter??{});}catch{return json({error:'Invalid catalog filter'},400);}
  if(!await reserveTenantRead(env,tenant.tenantKey))return json({error:'QA read budget unavailable or exhausted'},429);
  try{
   const client=new JumbulaWebConnectClient({baseUrl:tenant.apiBaseUrl,webConnectId:tenant.webConnectId,fetchImpl});
   const snapshot=await client.getCatalogSnapshot(filter);
   const normalized=normalizeJumbulaCatalog({tenant,...snapshot,receivedAt:new Date().toISOString()});
   return json({status:'ok',source:'jumbula-qa',tenantKey:tenant.tenantKey,readOnly:true,data:normalized});
  }catch{return json({error:'Jumbula QA catalog request failed'},502);}
 };
}
