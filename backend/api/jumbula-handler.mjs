import {JumbulaWebConnectClient,validateWebConnectFilter} from '../integrations/jumbula/webconnect-client.mjs';
import {normalizeJumbulaCatalog} from '../integrations/jumbula/normalizer.mjs';
import {discoverJumbula,validateJumbulaCriteria} from '../agent/jumbula-discovery.mjs';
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
  const response=await stub.fetch('https://budget.internal/reserve-jumbula',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tenantKey,units:4})});
  return response.status===204;
 }catch{return false;}
}
export function createJumbulaHandler({fetchImpl=globalThis.fetch}={}){
 return async(request,env={})=>{
  const url=new URL(request.url);
  const match=url.pathname.match(/^\/api\/internal\/jumbula\/([a-z0-9][a-z0-9-]{0,39})\/(activities|recommendations)$/);
  if(!match)return json({error:'Not found'},404);
  if(env.JUMBULA_QA_ENABLED!=='true')return json({error:'Not found'},404);
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??''))return json({error:'JSON required'},415);
  if(!await authorizeJumbulaConsole(request,env))return json({error:'Unauthorized'},401);
  let body;try{body=await readJson(request);}catch{return json({error:'Invalid or oversized request'},400);}
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>match[2]==='activities'?!['filter'].includes(k):!['filter','criteria'].includes(k)))return json({error:'Invalid request'},400);
  let tenant;try{tenant=resolveJumbulaTenantConfig(match[1],env.JUMBULA_TENANT_MAP);}catch{return json({error:'Tenant is not provisioned for QA'},404);}
  let filter,criteria;try{filter=validateWebConnectFilter(body.filter??{});if(match[2]==='recommendations'){criteria=validateJumbulaCriteria(body.criteria??{});if(criteria.age===undefined)throw new TypeError('Child age is required for recommendations');}}catch{return json({error:'Invalid catalog filter or recommendation criteria'},400);}
  if(!await reserveTenantRead(env,tenant.tenantKey))return json({error:'QA read budget unavailable or exhausted'},429);
  try{
   const client=new JumbulaWebConnectClient({baseUrl:tenant.apiBaseUrl,webConnectId:tenant.webConnectId,fetchImpl});
   const snapshot=await client.getCatalogSnapshot(filter);
   const normalized=normalizeJumbulaCatalog({tenant,...snapshot,receivedAt:new Date().toISOString()});
   const data=match[2]==='recommendations'?{catalogSummary:{total:normalized.items.length,quarantined:normalized.quarantined.length,pagination:normalized.pagination},...discoverJumbula({catalog:normalized,criteria})}:normalized;
   return json({status:'ok',source:'jumbula-qa',tenantKey:tenant.tenantKey,readOnly:true,data});
  }catch{return json({error:'Jumbula QA catalog request failed'},502);}
 };
}
