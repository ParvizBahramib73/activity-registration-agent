import test from 'node:test';
import assert from 'node:assert/strict';
import {reserve,authorizeInference,InferenceBudget} from '../backend/security/budget.mjs';
test('five reservations per global minute; sixth rejected',()=>{
 let state;for(let i=0;i<5;i++){state=reserve(state,0);assert.ok(state);}
 assert.equal(reserve(state,0),null);assert.equal(reserve(state,60000).daily,6);
});
test('daily cap and UTC reset',()=>{
 let state;for(let i=0;i<100;i++)state=reserve(state,Math.floor(i/5)*60000);
 assert.equal(reserve(state,1200000),null);assert.equal(reserve(state,86400000).daily,1);
});
test('missing or wrong secret never reserves',async()=>{
 let calls=0;const env={DEMO_AI_SECRET:'x'.repeat(32),INFERENCE_BUDGET:{idFromName(){calls++;}}};
 assert.equal(await authorizeInference(new Request('https://demo.example'),env),false);assert.equal(calls,0);
});
test('reservation failures fail closed',async()=>{
 const secret='x'.repeat(32);const request=new Request('https://demo.example/api/demo/brightkids/chat',{method:'POST',headers:{Authorization:'Bearer '+secret}});
 for(const status of [204,429,500]){const env={DEMO_AI_SECRET:secret,INFERENCE_BUDGET:{idFromName:()=>1,get:()=>({fetch:async()=>new Response(null,{status})})}};assert.equal(await authorizeInference(request,env),status===204);}
 assert.equal(await authorizeInference(request,{DEMO_AI_SECRET:secret,INFERENCE_BUDGET:{idFromName(){throw Error('offline');}}}),false);
});
test('durable object stores counter across instances using transaction contract',async()=>{
 let state;const storage={transaction:async fn=>fn({get:async()=>state,put:async(k,v)=>{state=v;}})};
 const req=()=>new Request('https://budget.internal/reserve',{method:'POST'});
 assert.equal((await new InferenceBudget({storage}).fetch(req())).status,204);
 assert.equal((await new InferenceBudget({storage}).fetch(req())).status,204);
 assert.equal(state.daily,2);
});

test('invalid route, method or browser origin cannot reserve inference',async()=>{
 const secret='x'.repeat(32);let calls=0;
 const env={DEMO_AI_SECRET:secret,INFERENCE_BUDGET:{idFromName:()=>1,get:()=>({fetch:async()=>{calls++;return new Response(null,{status:204});}})}};
 const auth={Authorization:'Bearer '+secret};
 for(const request of [
 new Request('https://demo.example/api/demo/brightkids/chat',{headers:auth}),
 new Request('https://demo.example/api/demo/brightkids/registration',{method:'POST',headers:auth}),
 new Request('https://demo.example/api/demo/brightkids/chat',{method:'POST',headers:{...auth,Origin:'https://other.example'}}),
 new Request('https://demo.example/api/demo/brightkids/chat',{method:'POST',headers:{...auth,'Sec-Fetch-Site':'cross-site'}})
 ])assert.equal(await authorizeInference(request,env),false);
 assert.equal(calls,0);
 assert.equal(await authorizeInference(new Request('https://demo.example/api/demo/brightkids/chat',{method:'POST',headers:{...auth,Origin:'https://demo.example'}}),env),true);
 assert.equal(calls,1);
});

test('Jumbula snapshots reserve four upstream reads atomically per tenant',async()=>{
 let state;
 const storage={transaction:async fn=>fn({get:async()=>state,put:async(k,v)=>{state=v;}})};
 const makeRequest=(units=4)=>new Request('https://budget.internal/reserve-jumbula',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tenantKey:'demo-club',units})});
 const budget=new InferenceBudget({storage});
 assert.equal((await budget.fetch(makeRequest(1))).status,400);
 for(let i=0;i<5;i++)assert.equal((await budget.fetch(makeRequest())).status,204);
 assert.equal(state.perMinute,20);assert.equal(state.daily,20);
 assert.equal((await budget.fetch(makeRequest())).status,429);
});


test('concurrent QA snapshots respect the five-unit business budget',async()=>{
 let state;let queued=Promise.resolve();
 const storage={transaction(fn){const result=queued.then(()=>fn({get:async()=>state,put:async(key,value)=>{state=value;}}));queued=result.catch(()=>{});return result;}};
 const budget=new InferenceBudget({storage});
 const requests=Array.from({length:12},()=>budget.fetch(new Request('https://budget.internal/reserve-jumbula',{method:'POST',body:JSON.stringify({tenantKey:'test-club',units:5})})));
 const statuses=(await Promise.all(requests)).map(response=>response.status);
 assert.equal(statuses.filter(status=>status===204).length,4);assert.equal(statuses.filter(status=>status===429).length,8);assert.equal(state.daily,20);
});
