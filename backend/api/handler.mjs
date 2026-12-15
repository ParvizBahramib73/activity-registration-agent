import {simulateRegistration} from '../tools/registration.mjs';
import {validateContext} from '../agent/context.mjs';
import {MockProgramService} from '../tools/program-service.mjs';
import {discover} from '../agent/discovery.mjs';
import {workersAI} from '../providers/workers-ai.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
async function readBody(request) {
 const reader=request.body?.getReader(); if(!reader) throw new Error('empty');
 let total=0;const chunks=[];
 try {while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>4096){await reader.cancel();throw new Error('too large');}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export function createHandler(catalog) {
 return async (request,env={})=>{
  const path=new URL(request.url).pathname;
  if(request.method==='GET'&&path==='/health')return json({status:'ok',synthetic:true});
  if(request.method==='GET'&&path==='/favicon.ico')return new Response(null,{status:204});
  const match=path.match(/^\/api\/demo\/(brightkids|future-minds)\/(chat|registration|preferences)$/);
  if(!match)return json({error:'Not found'},404);
  if(request.method!=='POST')return json({error:'Method not allowed'},405);
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??''))return json({error:'JSON required'},415);
  let body;try{body=await readBody(request);}catch{return json({error:'Invalid or oversized body'},400);}
  if(match[2]==='registration'){const result=await simulateRegistration(new MockProgramService(catalog,match[1]),body);return json(result.data??{error:result.error},result.status);}
  if(match[2]==='preferences'){
   try{
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='context'))throw Error('Invalid preferences');
    const context=validateContext(body.context);
    const result=await discover({message:'Show programs',context,service:new MockProgramService(catalog,match[1])});
    return json({...result,mode:'mock',message:'Preferences updated. '+result.message});
   }catch{return json({error:'Invalid preferences'},400);}
  }
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['message','context','reset'].includes(k))||typeof body.message!=='string'||!body.message.trim()||body.message.length>500)return json({error:'Invalid message'},400);
  let context;try{if(body.reset!==undefined&&typeof body.reset!=='boolean')throw new Error('Invalid reset');context=validateContext(body.context===undefined?{}:body.context);if(body.reset)context={};}catch{return json({error:'Invalid context'},400);}
  // Public fictional catalogs only. Real inference is disabled unless a server-side
  // access/budget guard is supplied; never enable it via client input.
  const service=new MockProgramService(catalog,match[1]);
  let provider;
  if(env.ENABLE_AI==='true'&&env.AI&&typeof env.authorizeInference==='function'){
   try{if(await env.authorizeInference(request))provider=workersAI(env.AI);}catch{/* fail closed */}
  }
  try{return json(await discover({message:body.message,service,provider,context}));}catch{return json({error:'Unable to search'},400);}
 };
}
