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
const AGE_WORDS=new Map(['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen'].map((word,index)=>[word,index]));
function explicitAgeHint(message){
 const matches=[];
 const digitPatterns=[/\b(?:age|aged)\s*(?:is\s*)?(\d{1,4})\b/ig,/\b(\d{1,4})\s*[- ]?year[- ]old\b/ig,/\b(?:he|she|they|my child|my kid|my son|my daughter)\s+(?:is|are|will be|turns?)\s*(\d{1,4})\b/ig,/\b(?:he|she|they)(?:'s|’s)\s*(\d{1,4})\b/ig];
 for(const pattern of digitPatterns){for(const match of message.matchAll(pattern)){const age=Number(match[1]);if(Number.isInteger(age)&&age>=0&&age<=9999)matches.push(age);}}
 const wordPattern=/\b(?:age|aged)\s*(?:is\s+)?(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen)\b|\b(?:he|she|they|my child|my kid|my son|my daughter)\s+(?:is|are|will be|turns?)\s+(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen)\b|\b(?:he|she|they)(?:'s|’s)\s+(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen)\b|\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen)\s*[- ]?year[- ]old\b/ig;
 for(const match of message.matchAll(wordPattern)){const word=match[1]??match[2]??match[3]??match[4];if(AGE_WORDS.has(word.toLowerCase()))matches.push(AGE_WORDS.get(word.toLowerCase()));}
 const unique=[...new Set(matches)];
 if(unique.length>1)return {ambiguous:true};
 if(unique.length===1&&unique[0]>18)return {invalid:true};
 return {age:unique.length===1?unique[0]:undefined};
}
function getCatalogCategoryHints(catalog){
 const values=[];
 for(const item of catalog.items??[])for(const category of item.category??[]){
  for(const value of [category?.name,...(category?.subcategories??[])]){
   if(typeof value!=='string')continue;
   const safe=value.replace(/<[^>]*>/g,' ').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,80);
   if(safe&&!values.some(existing=>existing.toLowerCase()===safe.toLowerCase()))values.push(safe);
   if(values.length>=40)return values;
  }
 }
 return values;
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
  let filter,criteria,messageMode=false,previous={};
  try{
   filter=validateWebConnectFilter(body.filter??{});
   if(match[2]==='recommendations'&&body.message!==undefined){
    if(typeof body.message!=='string'||!body.message.trim()||body.message.length>500)return json({error:'Invalid parent message'},400);
    previous=validateJumbulaCriteria(body.previousCriteria??{});
    const ageHint=explicitAgeHint(body.message);
    if(ageHint.ambiguous)return json({status:'needs_input',prompt:'I noticed more than one child age. Which child should I use for this search?',criteria:previous});
    if(ageHint.invalid)return json({status:'needs_input',prompt:'This preview currently supports ages 0–18. Please confirm the child’s age.',criteria:previous});
    const seeded={...previous,...(ageHint.age===undefined?{}:{age:ageHint.age})};
    if(seeded.age===undefined)return json({status:'needs_input',prompt:'How old is your child?',criteria:previous});
    if(env.ENABLE_AI!=='true'||!env.AI)return json({error:'AI intent extraction is disabled'},503);
    criteria=seeded;messageMode=true;
   }else if(match[2]==='recommendations')criteria=validateJumbulaCriteria(body.criteria??{});
   if(match[2]==='recommendations'&&criteria.age===undefined)return json({error:'Child age is required for recommendations'},400);
  }catch{return json({error:'Invalid catalog filter or recommendation criteria'},400);}
  const useQaAnonymousToken=tenant.environment==='qa';
  if(!await reserveTenantRead(env,tenant,useQaAnonymousToken?5:4))return json({error:'QA read budget unavailable or exhausted'},429);
  try{
   const client=new JumbulaWebConnectClient({baseUrl:tenant.apiBaseUrl,webConnectId:tenant.webConnectId,fetchImpl});
   const snapshot=useQaAnonymousToken?await client.getPrivateQaCatalogSnapshot(tenant.businessDomain,filter):await client.getCatalogSnapshot(filter);
   const normalized=normalizeJumbulaCatalog({tenant,...snapshot,receivedAt:new Date().toISOString()});
   if(messageMode){
    const categoryHints=getCatalogCategoryHints(normalized);
    if(categoryHints.length===0)return json({status:'needs_input',prompt:'This club has no published activity categories available in the current QA catalog. Please check back later.',availableCategories:[],criteria});
    if(!await reserveJumbulaInference(env))return json({error:'AI inference budget unavailable or exhausted'},429);
    try{criteria=await jumbulaIntentAI(env.AI)(body.message,criteria,categoryHints);}
    catch(error){
     if(error?.code==='no_tool_call'||error?.code==='unsupported_category'){
      return json({status:'needs_input',prompt:'I could not confidently match that activity to this club’s catalog. Please choose an available category or describe what you are looking for.',availableCategories:categoryHints,criteria});
     }
     return json({error:'Unable to extract search criteria',code:['provider_request_failed','output_limit','no_tool_call','multiple_tool_calls','unexpected_tool','invalid_tool_json','invalid_tool_arguments','unsupported_category'].includes(error?.code)?error.code:'invalid_tool_arguments'},422);
    }
   }
   const data=match[2]==='recommendations'?{criteria,catalogSummary:{total:normalized.items.length,quarantined:normalized.quarantined.length,pagination:normalized.pagination},...discoverJumbula({catalog:normalized,criteria})}:normalized;
   return json({status:'ok',source:'jumbula-qa',tenantKey:tenant.tenantKey,readOnly:true,data});
  }catch{return json({error:'Jumbula QA catalog request failed'},502);}
 };
}
