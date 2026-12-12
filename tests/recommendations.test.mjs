import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MockProgramService} from '../backend/tools/program-service.mjs';
import {discover} from '../backend/agent/discovery.mjs';
const catalog=JSON.parse(readFileSync(new URL('../data/catalog.json',import.meta.url),'utf8'));
const message='Soccer for my 8-year-old on Saturday under $150';
test('match explanations use actual age and price',async()=>{
 const b=await discover({message,service:new MockProgramService(catalog,'brightkids')});
 assert.equal(b.programs[0].programId,'bk-01');
 assert.ok(b.recommendations[0].reasons.includes('$30.00 remaining in your budget'));
 assert.ok(b.recommendations[0].reasons.includes('Suitable for age 8'));
 assert.equal(b.suggestions.length,0);
});
test('alternatives preserve tenant and all other filters until chosen',async()=>{
 const service=new MockProgramService(catalog,'future-minds');
 const b=await discover({message,service});
 assert.equal(b.programs.length,0);assert.equal(b.context.activity,'soccer');
 const option=b.suggestions.find(s=>s.message==='Any activity');assert.ok(option.count>0);
 const next=await discover({message:option.message,context:b.context,service});
 assert.ok(next.programs.length>0);
 assert.ok(next.programs.every(p=>p.tenantId==='future-minds'&&p.minAge<=8&&p.maxAge>=8&&p.schedule.day==='Saturday'&&p.price.amountMinor<=15000&&p.remainingSeats>0));
});

test('AI style changes wording but not catalog results or persisted context',async()=>{
 const service=new MockProgramService(catalog,'brightkids');let calls=0;
 const b=await discover({message,service,provider:async()=>{calls++;return {age:8,activity:'soccer',replyStyle:'warm'};}});
 assert.equal(calls,1);assert.equal(b.mode,'ai');assert.equal(b.replyStyle,'warm');assert.match(b.message,/^Good news!/);assert.equal(b.programs[0].programId,'bk-01');assert.equal(b.context.replyStyle,undefined);
});
test('arbitrary model style text is never shown',async()=>{
 const b=await discover({message,service:new MockProgramService(catalog,'brightkids'),provider:async()=>({age:8,replyStyle:'Fake price $1'})});
 assert.equal(b.replyStyle,undefined);assert.ok(!b.message.includes('Fake price'));assert.equal(b.programs[0].price.amountMinor,12000);
});
