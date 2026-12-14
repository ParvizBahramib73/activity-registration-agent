import {JumbulaWebConnectClient,validateWebConnectFilter} from '../integrations/jumbula/webconnect-client.mjs';
import {normalizeJumbulaCatalog} from '../integrations/jumbula/normalizer.mjs';
import {discoverJumbula,validateJumbulaCriteria} from '../agent/jumbula-discovery.mjs';
import {jumbulaIntentAI} from '../providers/jumbula-intent.mjs';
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
async function reserveJumbulaInference(env){
 if(!env.INFERENCE_BUDGET)return false;
 try{
  const stub=env.INFERENCE_BUDGET.get(env.INFERENCE_BUDGET.idFromName('global-v1'));
  const response=await stub.fetch('https://budget.internal/reserve',{method:'POST'});
  return response.status===204;
 }catch{return false;}
}
async function reserveTenantRead(env,tenant,units){
 if(!env.INFERENCE_BUDGET)return false;
 try{
  const scope=tenant.environment==='qa'?'jumbula-read:qa-business:'+tenant.businessDomain.toLowerCase():'jumbula-read:'+tenant.tenantKey;
  const id=env.INFERENCE_BUDGET.idFromName(scope);
  const stub=env.INFERENCE_BUDGET.get(id);
  const response=await stub.fetch('https://budget.internal/reserve-jumbula',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tenantKey:tenant.tenantKey,units})});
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
  const allowedBodyKeys=match[2]==='activities'?['filter']:['filter','criteria','message','previousCriteria'];
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!allowedBodyKeys.includes(k)))return json({error:'Invalid request'},400);
  if(match[2]==='recommendations'&&body.criteria!==undefined&&body.message!==undefined)return json({error:'Provide criteria or message, not both'},400);
  let tenant;try{tenant=resolveJumbulaTenantConfig(match[1],env.JUMBULA_TENANT_MAP);}catch{return json({error:'Tenant is not provisioned for QA'},404);}
  let filter,criteria;try{
   filter=validateWebConnectFilter(body.filter??{});
   if(match[2]==='recommendations'&&body.message!==undefined){
    if(typeof body.message!=='string'||!body.message.trim()||body.message.length>500)return json({error:'Invalid parent message'},400);
    const previous=validateJumbulaCriteria(body.previousCriteria??{});
    if(env.ENABLE_AI!=='true'||!env.AI)return json({error:'AI intent extraction is disabled'},503);
    if(!await reserveJumbulaInference(env))return json({error:'AI inference budget unavailable or exhausted'},429);
    try{criteria=await jumbulaIntentAI(env.AI)(body.message,previous);}
    catch(error){
     if(error?.code==='no_tool_call'&&previous.age===undefined)return json({status:'needs_input',prompt:'How old is your child?',criteria:previous});
     return json({error:'Unable to extract search criteria',code:['provider_request_failed','output_limit','no_tool_call','multiple_tool_calls','unexpected_tool','invalid_tool_json','invalid_tool_arguments'].includes(error?.code)?error.code:'invalid_tool_arguments'},422);
    }
   }else if(match[2]==='recommendations')criteria=validateJumbulaCriteria(body.criteria??{});
   if(match[2]==='recommendations'&&criteria.age===undefined)return json({error:'Child age is required for recommendations'},400);
  }catch{return json({error:'Invalid catalog filter or recommendation criteria'},400);}
  const useQaAnonymousToken=tenant.environment==='qa';
  if(!await reserveTenantRead(env,tenant,useQaAnonymousToken?5:4))return json({error:'QA read budget unavailable or exhausted'},429);
  try{
   const client=new JumbulaWebConnectClient({baseUrl:tenant.apiBaseUrl,webConnectId:tenant.webConnectId,fetchImpl});
   const snapshot=useQaAnonymousToken?await client.getPrivateQaCatalogSnapshot(tenant.businessDomain,filter):await client.getCatalogSnapshot(filter);
   const normalized=normalizeJumbulaCatalog({tenant,...snapshot,receivedAt:new Date().toISOString()});
   const data=match[2]==='recommendations'?{criteria,catalogSummary:{total:normalized.items.length,quarantined:normalized.quarantined.length,pagination:normalized.pagination},...discoverJumbula({catalog:normalized,criteria})}:normalized;
   return json({status:'ok',source:'jumbula-qa',tenantKey:tenant.tenantKey,readOnly:true,data});
  }catch{return json({error:'Jumbula QA catalog request failed'},502);}
 };
}
