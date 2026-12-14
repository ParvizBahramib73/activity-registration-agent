import test from 'node:test';
import assert from 'node:assert/strict';
import {createJumbulaHandler} from '../backend/api/jumbula-handler.mjs';
import {authorizeJumbulaConsole} from '../backend/security/jumbula-console-auth.mjs';
import {reserveJumbulaRead,JUMBULA_DAILY_LIMIT,JUMBULA_MINUTE_LIMIT} from '../backend/security/budget.mjs';
import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
const secret='local-test-secret-'.padEnd(48,'x');
const widget='123e4567-e89b-42d3-a456-426614174000';
const mapping=JSON.stringify({'demo-club':{environment:'qa',webConnectId:widget,businessDomain:'demo-club',enabled:true,scopeType:'business',sandboxApproved:true}});
function budget(status=204){const calls=[];const stub={fetch:async(url,init)=>{calls.push({url,init});return new Response(null,{status});}};return {calls,binding:{idFromName:name=>name,get:()=>stub}};}
function request({token=secret,origin='https://private-test.example',body={filter:{offset:0,limit:50}},tenant='demo-club',endpoint='activities'}={}){
 return new Request('https://private-test.example/api/internal/jumbula/'+tenant+'/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(token===null?{}:{Authorization:'Bearer '+token}),...(origin===null?{}:{Origin:origin})},body:JSON.stringify(body)});
}
function env(overrides={}){const b=budget();return {JUMBULA_QA_ENABLED:'true',JUMBULA_INTERNAL_TOKEN:secret,JUMBULA_TENANT_MAP:mapping,INFERENCE_BUDGET:b.binding,_budgetCalls:b.calls,...overrides};}
const activityId='f0000000-0000-4000-8000-000000000001';
const payloads={
 '/GetWebConnectFilter':{success:true,data:{filters:{filter:null},defaultFilterValues:[]}},
 '/GetConfigurationSetting':{success:true,data:{availableViews:{tileView:true,calendarView:false,gridView:false},defaultView:'tilesView',widgetColumns:{description:true,dayAndTime:true,programDates:true,priceRange:true},enableMultipleProgramRegister:false,enableCrossDomainTracking:false,showDefaultImage:false}},
 '/GetWebConnectActivities':{success:true,data:{result:[{activityId,activityType:'Class',name:'QA Soccer',business:{domain:'demo-club',currency:'USD',timeZone:'UTC'},priceRange:{minimum:100,maximum:120},restriction:{ageType:'age',minimumAge:8,maximumAge:12},category:[{category:'Soccer',subCategory:[]}],day:[{dayOfWeek:'Saturday',startTime:'09:00',endTime:'10:00'}],spotLeft:10,isExpired:false,isFrozen:false,registration:{eligible:'Regular',expressButtonTitle:'Register',disableReason:''}}],totalCount:1,pageCount:1,currentPage:1,limit:50,offset:0}},
 '/GetWebConnectActivitiesSessions':{success:true,data:{activitySession:[{activityId,activityName:'QA Soccer',timeZone:'UTC',session:[]}],totalCount:1,pageCount:1,currentPage:1,limit:50,offset:0}}
};
const payload=url=>payloads[Object.keys(payloads).find(suffix=>url.endsWith(suffix))]??{success:false};
test('private Jumbula route is disabled by default and performs no upstream request',async()=>{
 let upstream=0;const handler=createJumbulaHandler({fetchImpl:async()=>{upstream++;throw Error('must not call');}});
 const response=await handler(request(),{JUMBULA_QA_ENABLED:'false'});
 assert.equal(response.status,404);assert.equal(upstream,0);
});
test('private Jumbula route requires a strong bearer token and same-origin request',async()=>{
 const handler=createJumbulaHandler({fetchImpl:async()=>{throw Error('must not call');}});
 const e=env();
 assert.equal((await handler(request({token:null}),e)).status,401);
 assert.equal((await handler(request({origin:'https://attacker.example'}),e)).status,401);
 assert.equal((await handler(request(),{...e,JUMBULA_INTERNAL_TOKEN:'short'})).status,401);
});
test('valid QA request fetches four anonymous reads and returns normalized catalog data',async()=>{
 const calls=[];const handler=createJumbulaHandler({fetchImpl:async(url,init)=>{calls.push({url,init});return Response.json(payload(url));}});
 const e=env();const response=await handler(request(),e);const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.source,'jumbula-qa');assert.equal(body.readOnly,true);
 assert.equal(body.data.items.length,1);assert.equal(body.data.items[0].name,'QA Soccer');
 assert.equal(body.data.items[0].businessDomain,'demo-club');
 assert.equal(body.data.items[0].familyHubUrl.startsWith('https://family.greenteaplanet.com/demo-club/activity-page/'),true);
 assert.deepEqual(calls.map(call=>call.url.split('/').at(-1)),['GetWebConnectFilter','GetConfigurationSetting','GetWebConnectActivities','GetWebConnectActivitiesSessions']);
 assert.equal(calls.length,4);
 for(const call of calls){assert.equal(call.init.headers.Authorization,undefined);assert.equal(call.init.credentials,'omit');}
 assert.deepEqual(calls.map(call=>call.init.method),['GET','GET','POST','POST']);
 assert.equal(e._budgetCalls.length,1);
 assert.deepEqual(JSON.parse(e._budgetCalls[0].init.body),{tenantKey:'demo-club',units:4});
});
test('invalid filters and unprovisioned tenants never call Jumbula',async()=>{
 let upstream=0;const handler=createJumbulaHandler({fetchImpl:async()=>{upstream++;return Response.json(payload);}});
 const e=env();
 assert.equal((await handler(request({body:{filter:{tenantId:'other'}}}),e)).status,400);
 assert.equal((await handler(request({tenant:'other-club'}),e)).status,404);
 assert.equal(upstream,0);
 assert.equal(e._budgetCalls.length,0);
});
test('read budget exhaustion blocks the upstream request',async()=>{
 let upstream=0;const handler=createJumbulaHandler({fetchImpl:async()=>{upstream++;return Response.json(payload);}});
 const b=budget(429);const e=env({INFERENCE_BUDGET:b.binding,_budgetCalls:b.calls});
 const response=await handler(request(),e);
 assert.equal(response.status,429);assert.equal(upstream,0);
});
test('cross-site fetch metadata is rejected',async()=>{
 const handler=createJumbulaHandler({fetchImpl:async()=>{throw Error('must not call');}});
 const e=env();const req=request();
 const headers=new Headers(req.headers);headers.set('Sec-Fetch-Site','cross-site');
 const forged=new Request(req,{headers});
 assert.equal((await handler(forged,e)).status,401);
});
test('private console token comparison rejects malformed values',async()=>{
 const req=request();
 assert.equal(await authorizeJumbulaConsole(req,env()),true);
 assert.equal(await authorizeJumbulaConsole(request({token:'bad'}),env()),false);
 assert.equal(await authorizeJumbulaConsole(request({origin:'https://evil.example'}),env()),false);
});
test('per-tenant read budget charges four upstream reads per snapshot',()=>{
 let state=null;let now=Date.UTC(2026,11,14,12,0,0);
 for(let i=0;i<JUMBULA_MINUTE_LIMIT/4;i++){state=reserveJumbulaRead(state,now);assert.ok(state);}
 assert.equal(state.perMinute,JUMBULA_MINUTE_LIMIT);
 assert.equal(reserveJumbulaRead(state,now),null);
 now+=60000;state=reserveJumbulaRead(state,now);assert.ok(state);
 const day=Math.floor(now/86400000),minute=Math.floor(now/60000);
 const almostFull={day,minute,daily:JUMBULA_DAILY_LIMIT-4,perMinute:0};
 const finalSlot=reserveJumbulaRead(almostFull,now);assert.equal(finalSlot.daily,JUMBULA_DAILY_LIMIT);
 assert.equal(reserveJumbulaRead(finalSlot,now),null);
 assert.ok(JUMBULA_DAILY_LIMIT>JUMBULA_MINUTE_LIMIT);
});
test('Jumbula QA console has no external scripts or persistent token storage',async()=>{
 const html=await readFile(new URL('../apps/demo/jumbula-console.html',import.meta.url),'utf8');
 assert.match(html,/type="password"/);assert.match(html,/token\.value=''/);
 assert.doesNotMatch(html,/localStorage|sessionStorage/);
 assert.match(html,/recommendations/);assert.match(html,/maxPrice/);assert.match(html,/currency/);assert.match(html,/const body=\{filter\}/);assert.match(html,/messageBox/);assert.match(html,/body\.message=message/);
});

test('private recommendations route applies deterministic criteria to normalized Jumbula data',async()=>{
 const calls=[];const handler=createJumbulaHandler({fetchImpl:async(url,init)=>{calls.push({url,init});return Response.json(payload(url));}});
 const e=env();const response=await handler(request({endpoint:'recommendations',body:{filter:{offset:0,limit:50},criteria:{age:10,activity:'Soccer',day:'Saturday',maxPrice:'120',currency:'USD'}}}),e);
 const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.data.summary.matched,1);
 assert.equal(body.data.matches[0].name,'QA Soccer');
 assert.equal(body.data.matches[0].recommendationState,'eligible');
 assert.equal(calls.length,4);assert.equal(e._budgetCalls.length,1);
});
test('private recommendations route rejects incomplete budget and unknown criteria before upstream calls',async()=>{
 let upstream=0;const handler=createJumbulaHandler({fetchImpl:async()=>{upstream++;return Response.json({});}});
 const e=env();
 assert.equal((await handler(request({endpoint:'recommendations',body:{criteria:{maxPrice:'100'}}}),e)).status,400);
 assert.equal((await handler(request({endpoint:'recommendations',body:{criteria:{activity:'Soccer'}}}),e)).status,400);
 assert.equal((await handler(request({endpoint:'recommendations',body:{criteria:{age:8,tenantKey:'other'}}}),e)).status,400);
 assert.equal(upstream,0);assert.equal(e._budgetCalls.length,0);
});

test('private console inline JavaScript parses successfully',async()=>{
 const html=await readFile(new URL('../apps/demo/jumbula-console.html',import.meta.url),'utf8');
 const start=html.indexOf('<script>')+'<script>'.length;const end=html.indexOf('</script>',start);const script=start>8&&end>start?html.slice(start,end):null;
 assert.ok(script);assert.doesNotThrow(()=>new Script(script));
});

test('private message route extracts explicit criteria with AI then runs deterministic catalog matching',async()=>{
 const upstream=[];let aiCalls=0;
 const handler=createJumbulaHandler({fetchImpl:async(url,init)=>{upstream.push({url,init});return Response.json(payload(url));}});
 const e=env({ENABLE_AI:'true',AI:{run:async(model,input)=>{aiCalls++;assert.equal(input.tools[0].function.name,'search_jumbula_activities');return {choices:[{message:{tool_calls:[{function:{name:'search_jumbula_activities',arguments:JSON.stringify({age:10,activity:'Soccer',day:'Saturday',maxPrice:'120',currency:'USD'})}}]}}]};}}});
 const response=await handler(request({endpoint:'recommendations',body:{filter:{offset:0,limit:50},message:'My child is 10, looking for soccer on Saturday under USD 120.'}}),e);
 const body=await response.json();
 assert.equal(response.status,200);assert.equal(aiCalls,1);
 assert.deepEqual(body.data.criteria,{age:10,activity:'Soccer',day:'Saturday',maxPrice:'120',currency:'USD'});
 assert.equal(body.data.summary.matched,1);assert.equal(upstream.length,4);
 assert.equal(e._budgetCalls.length,2);
 assert.equal(JSON.parse(e._budgetCalls[1].init.body).units,4);
});
test('private message route asks for age without querying the catalog when age is unknown',async()=>{
 let upstream=0,aiCalls=0;const handler=createJumbulaHandler({fetchImpl:async()=>{upstream++;return Response.json({});}});
 const e=env({ENABLE_AI:'true',AI:{run:async()=>{aiCalls++;return {choices:[{message:{content:'Please provide age.'}}]};}}});
 const response=await handler(request({endpoint:'recommendations',body:{message:'Find swimming classes.'}}),e);
 const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.status,'needs_input');assert.match(body.prompt,/How old/);
 assert.equal(aiCalls,1);assert.equal(upstream,0);assert.equal(e._budgetCalls.length,1);
});
test('AI intent mode remains disabled unless explicitly enabled server-side',async()=>{
 let upstream=0;const handler=createJumbulaHandler({fetchImpl:async()=>{upstream++;return Response.json({});}});
 const response=await handler(request({endpoint:'recommendations',body:{message:'Soccer for age 8.'}}),env());
 assert.equal(response.status,503);assert.equal(upstream,0);
});
test('AI model cannot inject tenant or registration data into search criteria',async()=>{
 let upstream=0;const handler=createJumbulaHandler({fetchImpl:async()=>{upstream++;return Response.json({});}});
 const e=env({ENABLE_AI:'true',AI:{run:async()=>({choices:[{message:{tool_calls:[{function:{name:'search_jumbula_activities',arguments:JSON.stringify({age:8,tenantKey:'other'})}}]}}]})}});
 const response=await handler(request({endpoint:'recommendations',body:{message:'My child is 8.'}}),e);
 assert.equal(response.status,422);assert.equal(upstream,0);
});

test('AI inference budget exhaustion stops intent extraction before model or catalog calls',async()=>{
 let aiCalls=0,upstream=0;const handler=createJumbulaHandler({fetchImpl:async()=>{upstream++;return Response.json({});}});
 const b=budget(429);const e=env({ENABLE_AI:'true',AI:{run:async()=>{aiCalls++;return {}; }},INFERENCE_BUDGET:b.binding,_budgetCalls:b.calls});
 const response=await handler(request({endpoint:'recommendations',body:{message:'My child is 8.'}}),e);
 assert.equal(response.status,429);assert.equal(aiCalls,0);assert.equal(upstream,0);
});
