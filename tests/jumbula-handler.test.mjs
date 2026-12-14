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
const upstreamToken='synthetic.qa-bearer.for-tests';
const payloads={
 '/anonymous-token':{success:true,tokenType:'Bearer',expiresIn:600,accessToken:upstreamToken},
 '/GetWebConnectFilter':{success:true,data:{filters:{filter:{}},defaultFilterValues:[]}},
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
test('private QA request bootstraps a bearer then reads and normalizes the catalog',async()=>{
 const calls=[];const handler=createJumbulaHandler({fetchImpl:async(url,init)=>{calls.push({url,init});return Response.json(payload(url));}});
 const e=env();const response=await handler(request(),e);const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.source,'jumbula-qa');assert.equal(body.readOnly,true);
 assert.equal(body.data.items.length,1);assert.equal(body.data.items[0].name,'QA Soccer');
 assert.equal(body.data.items[0].businessDomain,'demo-club');
 assert.equal(body.data.items[0].familyHubUrl.startsWith('https://family.greenteaplanet.com/demo-club/activity-page/'),true);
 assert.deepEqual(calls.map(call=>call.url.split('/').at(-1)),['anonymous-token','GetWebConnectFilter','GetConfigurationSetting','GetWebConnectActivities','GetWebConnectActivitiesSessions']);
 assert.equal(calls.length,5);
 const [bootstrap,...reads]=calls;
 assert.equal(bootstrap.url,'https://apigateway.greenteaplanet.com/v1/Oauth/anonymous-token');
 assert.deepEqual(JSON.parse(bootstrap.init.body),{businessDomain:'demo-club'});
 assert.deepEqual(bootstrap.init.headers,{Accept:'application/json','Content-Type':'application/json'});
 for(const call of reads)assert.equal(call.init.headers.Authorization,'Bearer '+upstreamToken);
 for(const call of calls){assert.equal(call.init.credentials,'omit');assert.equal(call.init.redirect,'error');}
 assert.equal(JSON.stringify(body).includes(upstreamToken),false);
 assert.deepEqual(calls.map(call=>call.init.method),['POST','GET','GET','POST','POST']);
 assert.equal(e._budgetCalls.length,1);
 assert.deepEqual(JSON.parse(e._budgetCalls[0].init.body),{tenantKey:'demo-club',units:5});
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
test('per-tenant read budget charges five upstream requests per QA snapshot',()=>{
 let state=null;let now=Date.UTC(2026,11,14,12,0,0);
 for(let i=0;i<JUMBULA_MINUTE_LIMIT/5;i++){state=reserveJumbulaRead(state,now,5);assert.ok(state);}
 assert.equal(state.perMinute,JUMBULA_MINUTE_LIMIT);assert.equal(reserveJumbulaRead(state,now,5),null);
 now+=60000;state=reserveJumbulaRead(state,now,5);assert.ok(state);
 const day=Math.floor(now/86400000),minute=Math.floor(now/60000);const almostFull={day,minute,daily:JUMBULA_DAILY_LIMIT-5,perMinute:0};
 const finalSlot=reserveJumbulaRead(almostFull,now,5);assert.equal(finalSlot.daily,JUMBULA_DAILY_LIMIT);assert.equal(reserveJumbulaRead(finalSlot,now,5),null);assert.ok(JUMBULA_DAILY_LIMIT>JUMBULA_MINUTE_LIMIT);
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
 assert.equal(calls.length,5);assert.equal(e._budgetCalls.length,1);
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

test('private message route supplies bounded catalog categories then matches the same snapshot',async()=>{
 const upstream=[];let aiCalls=0;let aiSawCatalog=false;
 const handler=createJumbulaHandler({fetchImpl:async(url,init)=>{upstream.push({url,init});return Response.json(payload(url));}});
 const e=env({ENABLE_AI:'true',AI:{run:async(model,input)=>{aiCalls++;assert.equal(input.tools[0].function.name,'search_jumbula_activities');const prompt=JSON.parse(input.messages[1].content);aiSawCatalog=prompt.availableCategories.includes('Soccer');assert.deepEqual(input.tools[0].function.parameters.properties.activity.enum,['Soccer']);return {choices:[{message:{tool_calls:[{function:{name:'search_jumbula_activities',arguments:JSON.stringify({age:10,activity:'Soccer',day:'Saturday',maxPrice:'120',currency:'USD'})}}]}}]};}}});
 const response=await handler(request({endpoint:'recommendations',body:{filter:{offset:0,limit:50},message:'My child is 10, looking for soccer on Saturday under USD 120.'}}),e);
 const body=await response.json();
 assert.equal(response.status,200);assert.equal(aiCalls,1);assert.equal(aiSawCatalog,true);
 assert.deepEqual(body.data.criteria,{age:10,activity:'Soccer',day:'Saturday',maxPrice:'120',currency:'USD'});
 assert.equal(body.data.summary.matched,1);assert.equal(upstream.length,5);
 assert.equal(e._budgetCalls.length,2);
 assert.equal(e._budgetCalls[0].url,'https://budget.internal/reserve-jumbula');
 assert.deepEqual(JSON.parse(e._budgetCalls[0].init.body),{tenantKey:'demo-club',units:5});
 assert.equal(e._budgetCalls[1].url,'https://budget.internal/reserve');
 assert.equal(e._budgetCalls[1].init.body,undefined);
});
test('private message route asks for age without querying the catalog when age is unknown',async()=>{
 let upstream=0,aiCalls=0;const handler=createJumbulaHandler({fetchImpl:async()=>{upstream++;return Response.json({});}});
 const e=env({ENABLE_AI:'true',AI:{run:async()=>{aiCalls++;return {choices:[{message:{content:'Please provide age.'}}]};}}});
 const response=await handler(request({endpoint:'recommendations',body:{message:'Find swimming classes.'}}),e);
 const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.status,'needs_input');assert.match(body.prompt,/How old/);
 assert.equal(aiCalls,0);assert.equal(upstream,0);assert.equal(e._budgetCalls.length,0);
});
test('AI intent mode remains disabled unless explicitly enabled server-side',async()=>{
 let upstream=0;const handler=createJumbulaHandler({fetchImpl:async()=>{upstream++;return Response.json({});}});
 const response=await handler(request({endpoint:'recommendations',body:{message:'Soccer for age 8.'}}),env());
 assert.equal(response.status,503);assert.equal(upstream,0);
});
test('AI model cannot inject tenant or registration data into search criteria',async()=>{
 let upstream=0;const handler=createJumbulaHandler({fetchImpl:async url=>{upstream++;return Response.json(payload(url));}});
 const e=env({ENABLE_AI:'true',AI:{run:async()=>({choices:[{message:{tool_calls:[{function:{name:'search_jumbula_activities',arguments:JSON.stringify({age:8,tenantKey:'other'})}}]}}]})}});
 const response=await handler(request({endpoint:'recommendations',body:{message:'My child is 8.'}}),e);
 assert.equal(response.status,422);assert.equal(upstream,5);
});

test('AI inference budget is reserved only after one successful catalog snapshot',async()=>{
 let aiCalls=0,upstream=0;const calls=[];
 const handler=createJumbulaHandler({fetchImpl:async url=>{upstream++;return Response.json(payload(url));}});
 const binding={idFromName:name=>name,get:name=>({fetch:async(url,init)=>{calls.push({name,url,init});return new Response(null,{status:name==='global-v1'?429:204});}})};
 const e=env({ENABLE_AI:'true',AI:{run:async()=>{aiCalls++;return {}; }},INFERENCE_BUDGET:binding});
 const response=await handler(request({endpoint:'recommendations',body:{message:'My child is 8.'}}),e);
 assert.equal(response.status,429);assert.equal(aiCalls,0);assert.equal(upstream,5);
 assert.deepEqual(calls.map(x=>x.name),['jumbula-read:qa-business:demo-club','global-v1']);
});

test('empty QA catalog categories ask for clarification without spending AI inference',async()=>{
 let aiCalls=0;const handler=createJumbulaHandler({fetchImpl:async url=>{
  const value=payload(url);
  if(url.endsWith('/GetWebConnectActivities'))return Response.json({...value,data:{...value.data,result:[{...value.data.result[0],category:[]}]}});
  return Response.json(value);
 }});
 const b=budget();const e=env({ENABLE_AI:'true',AI:{run:async()=>{aiCalls++;return {}; }},INFERENCE_BUDGET:b.binding,_budgetCalls:b.calls});
 const response=await handler(request({endpoint:'recommendations',body:{message:'My child is 8 and wants swimming.'}}),e);const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.status,'needs_input');assert.deepEqual(body.availableCategories,[]);
 assert.equal(aiCalls,0);assert.equal(b.calls.length,1);assert.equal(b.calls[0].url,'https://budget.internal/reserve-jumbula');
});


test('QA preflight fails closed on forbidden, failed and malformed filter responses',async()=>{
 for(const response of [Response.json({}, {status:401}),Response.json({}, {status:403}),Response.json({}, {status:500}),Response.json({success:false,data:{filters:{filter:{}}}}),Response.json({success:true,data:{filters:{filter:null}}})]){
  const calls=[];const handler=createJumbulaHandler({fetchImpl:async url=>{calls.push(url.split('/').at(-1));return url.endsWith('/anonymous-token')?Response.json(payload(url)):response;}});
  assert.equal((await handler(request(),env())).status,502);assert.deepEqual(calls,['anonymous-token','GetWebConnectFilter']);
 }
});

test('QA bootstrap failure stops before preflight and does not echo upstream data',async()=>{
 const calls=[];const handler=createJumbulaHandler({fetchImpl:async url=>{calls.push(url.split('/').at(-1));return Response.json({success:false,accessToken:upstreamToken,tokenType:'Bearer'});}});
 const response=await handler(request(),env());assert.equal(response.status,502);assert.deepEqual(calls,['anonymous-token']);assert.equal((await response.text()).includes(upstreamToken),false);
});

test('QA bearer is neither returned nor logged when upstream echoes it',async t=>{
 const logs=['log','info','warn','error','debug'].map(method=>t.mock.method(console,method,()=>{}));const calls=[];
 const handler=createJumbulaHandler({fetchImpl:async url=>{calls.push(url.split('/').at(-1));if(url.endsWith('/GetConfigurationSetting'))return Response.json({success:true,data:{unexpected:upstreamToken}});return Response.json(payload(url));}});
 const response=await handler(request(),env());assert.equal(response.status,502);assert.equal((await response.text()).includes(upstreamToken),false);assert.equal(logs.every(log=>log.mock.callCount()===0),true);assert.deepEqual(calls,['anonymous-token','GetWebConnectFilter','GetConfigurationSetting']);
});

test('private development catalog does not bootstrap or send a QA bearer',async()=>{
 const calls=[];const handler=createJumbulaHandler({fetchImpl:async(url,init)=>{calls.push({url,init});return Response.json(payload(url));}});
 const e=env({JUMBULA_TENANT_MAP:mapping.replace('"environment":"qa"','"environment":"development"')});
 assert.equal((await handler(request(),e)).status,200);assert.equal(calls.length,4);assert.equal(calls.every(({url,init})=>new URL(url).hostname==='apigateway.aftersearch.com'&&init.headers.Authorization===undefined),true);assert.equal(JSON.parse(e._budgetCalls[0].init.body).units,4);
});

test('QA catalog aliases share a business budget and cannot override tenant config',async()=>{
 const objectNames=[];const e=env({JUMBULA_TENANT_MAP:JSON.stringify({...JSON.parse(mapping),alias:{...JSON.parse(mapping)['demo-club'],businessDomain:'DEMO-CLUB'}}),INFERENCE_BUDGET:{idFromName:name=>{objectNames.push(name);return name;},get:()=>({fetch:async()=>new Response(null,{status:429})})}});
 const handler=createJumbulaHandler({fetchImpl:async()=>assert.fail('Budget denial must block token issuance')});
 assert.equal((await handler(request(),e)).status,429);assert.equal((await handler(request({tenant:'alias'}),e)).status,429);assert.equal(objectNames.length,2);assert.equal(objectNames[0],objectNames[1]);assert.equal((await handler(request({body:{filter:{businessDomain:'unapproved'}}}),e)).status,400);
});

test('QA stops before the next catalog call when the bearer expires during the snapshot',async t=>{
 let now=10000;t.mock.method(Date,'now',()=>now);const operations=[];
 const handler=createJumbulaHandler({fetchImpl:async url=>{operations.push(url.split('/').at(-1));if(url.endsWith('/anonymous-token'))return Response.json({...payload(url),expiresIn:1});now=11000;return Response.json(payload(url));}});
 assert.equal((await handler(request(),env())).status,502);assert.deepEqual(operations,['anonymous-token','GetWebConnectFilter']);
});

test('QA authorization failure after filters stops the remaining catalog requests',async()=>{
 const operations=[];const handler=createJumbulaHandler({fetchImpl:async url=>{operations.push(url.split('/').at(-1));return url.endsWith('/GetConfigurationSetting')?new Response(null,{status:403}):Response.json(payload(url));}});
 assert.equal((await handler(request(),env())).status,502);assert.deepEqual(operations,['anonymous-token','GetWebConnectFilter','GetConfigurationSetting']);
});


test('explicit age words are accepted but ambiguous or absent age asks before catalog access',async()=>{
 let upstream=0,aiCalls=0;const handler=createJumbulaHandler({fetchImpl:async url=>{upstream++;return Response.json(payload(url));}});
 const e=env({ENABLE_AI:'true',AI:{run:async()=>{aiCalls++;return {};}}});
 const noAge=await handler(request({endpoint:'recommendations',body:{message:'Find swimming classes.'}}),e);
 const wordAge=await handler(request({endpoint:'recommendations',body:{message:'My nine-year-old wants swimming.'}}),e);
 const ambiguousAge=await handler(request({endpoint:'recommendations',body:{message:'My 8-year-old and 10-year-old both want soccer.',previousCriteria:{age:8}}}),e);
 const noAgeBody=await noAge.json();const wordAgeText=await wordAge.text();const ambiguousBody=await ambiguousAge.json();
 assert.equal(noAge.status,200);assert.equal(noAgeBody.status,'needs_input');assert.equal(wordAge.status,200,wordAgeText);
 assert.equal(ambiguousAge.status,200);assert.equal(ambiguousBody.status,'needs_input');assert.match(ambiguousBody.prompt,/more than one child age/);
 assert.equal(aiCalls,1);assert.equal(upstream,5);
});

test('explicit age outside supported range never falls back to a previous age',async()=>{
 let upstream=0,aiCalls=0;const handler=createJumbulaHandler({fetchImpl:async url=>{upstream++;return Response.json(payload(url));}});
 const e=env({ENABLE_AI:'true',AI:{run:async()=>{aiCalls++;return {};}}});
 const response=await handler(request({endpoint:'recommendations',body:{message:'My kid is 19.',previousCriteria:{age:8}}}),e);const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.status,'needs_input');assert.match(body.prompt,/supports ages 0–18/);
 assert.equal(aiCalls,0);assert.equal(upstream,0);assert.equal(e._budgetCalls.length,0);
});

test('common kid wording and typographic contractions identify explicit ages',async()=>{
 const handler=createJumbulaHandler({fetchImpl:async url=>Response.json(payload(url))});
 const e=env({ENABLE_AI:'true',AI:{run:async(model,input)=>{const p=JSON.parse(input.messages[1].content);const age=p.previousCriteria.age;return {choices:[{message:{tool_calls:[{function:{name:'search_jumbula_activities',arguments:JSON.stringify({age,activity:'Soccer'})}}]}}]};}}});
 for(const [message,age] of [['My kid is 8.','8'],['She’s 9 and likes soccer.','9']]){
  const response=await handler(request({endpoint:'recommendations',body:{message}}),e);const body=await response.json();
  assert.equal(response.status,200);assert.equal(body.data.criteria.age,Number(age));
 }
});

test('contraction age is recognized before catalog access',async()=>{
 const handler=createJumbulaHandler({fetchImpl:async url=>Response.json(payload(url))});
 const e=env({ENABLE_AI:'true',AI:{run:async()=>({choices:[{message:{tool_calls:[{function:{name:'search_jumbula_activities',arguments:JSON.stringify({age:11,activity:'Soccer'})}}]}}]})}});
 const response=await handler(request({endpoint:'recommendations',body:{message:"He's 11 and wants soccer."}}),e);const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.data.criteria.age,11);assert.equal(body.data.summary.matched,1);
});

test('unsupported catalog category returns clarification instead of fabricated matches',async()=>{
 const handler=createJumbulaHandler({fetchImpl:async url=>Response.json(payload(url))});
 const e=env({ENABLE_AI:'true',AI:{run:async()=>({choices:[{message:{tool_calls:[{function:{name:'search_jumbula_activities',arguments:JSON.stringify({age:8,activity:'Gymnastics'})}}]}}]})}});
 const response=await handler(request({endpoint:'recommendations',body:{message:'My child is 8 and wants gymnastics.'}}),e);const body=await response.json();
 assert.equal(response.status,200);assert.equal(body.status,'needs_input');assert.deepEqual(body.availableCategories,['Soccer']);assert.equal(body.criteria.age,8);
});
