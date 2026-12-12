import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHandler} from '../backend/api/handler.mjs';
import {discover,mockFilters} from '../backend/agent/discovery.mjs';
import {MockProgramService} from '../backend/tools/program-service.mjs';
const catalog=JSON.parse(readFileSync(new URL('../data/catalog.json',import.meta.url),'utf8'));
const handler=createHandler(catalog);
const original={age:8,activity:'soccer',day:'Saturday',maxPriceMinor:15000};
const post=(club,context,env={})=>handler(new Request('https://demo.example/api/demo/'+club+'/preferences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({context})}),env);
test('explicit age correction preserves other filters and avoids outdated matches',async()=>{
 const result=await discover({message:"Sorry, he's actually 11.",context:original,service:new MockProgramService(catalog,'brightkids')});
 assert.deepEqual(result.context,{...original,age:11});
 assert.match(result.message,/age updated from 8 to 11/);
 assert.ok(result.programs.every(p=>p.minAge<=11&&p.maxAge>=11));
 assert.equal(result.programs.some(p=>p.programId==='bk-01'),false);
});
test('ambiguous numeric budget correction is not a child age',()=>{
 assert.equal(mockFilters('Actually 11 dollars').age,undefined);
 assert.equal(mockFilters('Actually 11.50').age,undefined);
 assert.equal(mockFilters("She's actually 11.").age,11);
});
test('structured edit and undo bypass model and authorization reservation',async()=>{
 let calls=0;const env={ENABLE_AI:'true',AI:{run:async()=>{calls++;throw Error('unexpected');}},authorizeInference:async()=>{calls++;return true;}};
 const changed=await (await post('brightkids',{...original,age:11},env)).json();
 assert.equal(changed.context.age,11);assert.equal(changed.mode,'mock');
 const restored=await (await post('brightkids',original,env)).json();
 assert.deepEqual(restored.context,original);assert.equal(restored.programs[0].programId,'bk-01');assert.equal(calls,0);
});
test('invalid edits and forged tenant fields rejected',async()=>{
 for(const context of [{age:19},{age:-1},{age:'8'},{maxPriceMinor:-1},{age:8,tenantId:'brightkids'},{age:8,day:'Someday'}])assert.equal((await post('brightkids',context)).status,400);
});
test('removing activity keeps age and tenant constraints',async()=>{
 const context={age:8,day:'Saturday',maxPriceMinor:15000};
 const r=await (await post('future-minds',context)).json();
 assert.deepEqual(r.context,context);assert.ok(r.programs.length>0);
 assert.ok(r.programs.every(p=>p.tenantId==='future-minds'&&p.minAge<=8&&p.maxAge>=8&&p.schedule.day==='Saturday'&&p.price.amountMinor<=15000));
});
