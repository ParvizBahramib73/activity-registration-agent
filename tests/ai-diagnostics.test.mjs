import test from 'node:test';
import assert from 'node:assert/strict';
import {workersAI} from '../backend/providers/workers-ai.mjs';
import {discover,mockFilters} from '../backend/agent/discovery.mjs';
const message='My fictional child is eight; looking for football on Saturday under $150.';
test('written age and football alias',()=>assert.deepEqual(mockFilters(message),{age:8,activity:'soccer',day:'Saturday',maxPriceMinor:15000}));
test('provider failures have bounded diagnostic codes',async()=>{
 for(const [result,code] of [[{},'no_tool_call'],[{choices:[{finish_reason:'length'}]},'output_limit'],[{tool_calls:[{name:'search_programs',arguments:'not json'}]},'invalid_tool_json'],[{tool_calls:[{name:'other',arguments:{}}]},'unexpected_tool']]){
 await assert.rejects(workersAI({run:async()=>result})(message),{code});
 }
});
test('provider error details are not exposed',async()=>{
 const b=await discover({message,service:{search:()=>[]},provider:workersAI({run:async()=>{throw Error('private upstream detail');}})});
 assert.equal(b.mode,'mock');assert.equal(b.fallback,true);assert.equal(b.diagnostic,'provider_request_failed');assert.ok(!JSON.stringify(b).includes('private upstream detail'));
});
test('successful tool call accepts flat arguments and low reasoning',async()=>{
 const provider=workersAI({run:async(model,input)=>{assert.equal(input.reasoning_effort,'low');assert.equal(input.max_tokens,512);return {tool_calls:[{name:'search_programs',arguments:{age:8,activity:'soccer'}}]};}});
 assert.deepEqual(await provider(message),{age:8,activity:'soccer'});
});
